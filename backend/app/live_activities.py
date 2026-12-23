"""Session-scoped Apple Live Activity updates for orders already opened on an iPhone."""
import asyncio
import base64
import hashlib
import json
import logging
import time
from datetime import UTC, datetime, timedelta, timezone
from functools import lru_cache

import httpx
import jwt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from sqlalchemy import DateTime, ForeignKey, String, Text, delete, select, update
from sqlalchemy.orm import Mapped, Session, mapped_column

from .app_commerce import utc
from .commerce_models import AppOrder
from .config import get_settings
from .customer_codes import order_number
from .db import Base, SessionLocal, get_db
from .delivery_eta import arrival_fields
from .models import RefreshToken
from .routes_club import member
from .security import token_hash

router = APIRouter(prefix="/v1/account/live-activities", tags=["live-activities"])
EAT = timezone(timedelta(hours=3))
STAGES = {
    "paid": ("Order confirmed", "Confirmed"),
    "preparing": ("Preparing your order", "Preparing"),
    "ready": ("Your order is ready", "Ready"),
    "out_for_delivery": ("Out for delivery", "On the way"),
    "completed": ("Order complete", "Done"),
}


class Activity(Base):
    __tablename__ = "order_live_activities"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"))
    order_id: Mapped[int] = mapped_column(ForeignKey("app_orders.id", ondelete="CASCADE"))
    session_hash: Mapped[str] = mapped_column(String(64), index=True)
    token: Mapped[str] = mapped_column(Text)
    next_check: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_state: Mapped[str] = mapped_column(String(128), default="")


class Registration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    activity_id: str = Field(pattern=r"^[A-Za-z0-9-]{1,64}$")
    reference: str = Field(pattern=r"^APP-[A-Za-z0-9-]{1,46}$")
    push_token: SecretStr = Field(min_length=32, max_length=512)
    refresh_token: SecretStr = Field(min_length=32, max_length=512)

    @field_validator("push_token")
    @classmethod
    def apple_token(cls, value):
        raw = value.get_secret_value()
        if len(raw) % 2 or any(char not in "0123456789abcdefABCDEF" for char in raw):
            raise ValueError("Invalid activity token")
        return value


def enabled():
    s = get_settings()
    return bool(s.live_activities_enabled and s.apns_team_id and s.apns_key_id and s.apns_private_key)


def cipher():
    key = hashlib.sha256(("activitykit-v1:" + get_settings().jwt_secret).encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def valid_session(session, owner, now):
    return session and session.customer_id == owner and not session.revoked and utc(session.expires_at) > now


def paid(order):
    return order and order.payment_state == "completed" and order.paid_at and order.total_minor > 0


@router.post("")
def register(data: Registration, actor=Depends(member), db: Session = Depends(get_db)):
    if not enabled():
        return {"enabled": False}
    now = datetime.now(UTC)
    digest = token_hash(data.refresh_token.get_secret_value())
    if not valid_session(db.get(RefreshToken, digest, with_for_update=True), actor.id, now):
        raise HTTPException(409, "Session changed. Please try again.")
    order = db.scalar(select(AppOrder).where(AppOrder.reference == data.reference, AppOrder.customer_id == actor.id))
    if not paid(order) or order.state not in STAGES or order.state == "completed":
        raise HTTPException(404, "Active order not found.")
    row = db.get(Activity, data.activity_id, with_for_update=True)
    if row and (row.customer_id != actor.id or row.order_id != order.id or row.session_hash != digest):
        raise HTTPException(409, "Activity already registered.")
    # A session can have only one visible order, even after a lost unregister request.
    db.execute(delete(Activity).where(Activity.session_hash == digest, Activity.id != data.activity_id))
    if not row:
        row = Activity(id=data.activity_id, customer_id=actor.id, session_hash=digest,
                       order_id=order.id, expires_at=now + timedelta(hours=8))
        db.add(row)
    row.token = cipher().encrypt(data.push_token.get_secret_value().encode()).decode()
    row.next_check, row.last_state = now, ""
    db.commit()
    return {"enabled": True}


@router.delete("/{identity}")
def unregister(identity: str, actor=Depends(member), db: Session = Depends(get_db)):
    db.execute(delete(Activity).where(Activity.id == identity, Activity.customer_id == actor.id))
    db.commit()
    return {"enabled": False}


def payload(order, eta, now):
    stage = order.state if paid(order) and order.state in STAGES else "refresh"
    final = stage in ("completed", "refresh")
    label, compact = STAGES.get(stage, ("Open Cake City for an update", "Open app"))
    props = {"orderNumber": order_number(order), "stage": stage,
             "statusLabel": label, "compactLabel": compact,
             "updatedAt": now.astimezone(EAT).strftime("%H:%M EAT")}
    mode = order.snapshot.get("checkout", {}).get("fulfilment")
    if mode in ("pickup", "delivery"):
        props["fulfilment"] = mode
    stamp = int(now.timestamp())
    aps = {"event": "end" if final else "update", "timestamp": stamp}
    if final:
        aps["dismissal-date"] = stamp + (8 if stage == "completed" else -1)
    else:
        aps["stale-date"] = stamp + 120
        if mode == "delivery" and stage == "out_for_delivery" and eta:
            arrival = datetime.fromisoformat(eta["estimated_arrival_at"])
            expires = min(arrival, datetime.fromisoformat(eta["eta_valid_until"]))
            if now < expires <= now + timedelta(seconds=120):
                props["arrivalLabel"] = arrival.astimezone(EAT).strftime("%I:%M %p EAT").lstrip("0")
                aps["stale-date"] = int(expires.timestamp())
    aps["content-state"] = {"name": "CakeCityOrder", "props": json.dumps(props, separators=(",", ":"))}
    return {"aps": aps}


@lru_cache(maxsize=1)
def authorization(period):
    s = get_settings()
    return jwt.encode({"iss": s.apns_team_id, "iat": int(time.time())},
                      s.apns_private_key.replace("\\n", "\n"), algorithm="ES256", headers={"kid": s.apns_key_id})


def send(transport, token, body):
    # Use the transport directly. httpx.Client logs request URLs containing device tokens.
    request = httpx.Request("POST", "https://api.push.apple.com/3/device/" + token, json=body,
        headers={"authorization": "bearer " + authorization(int(time.time()) // 2400),
                 "apns-push-type": "liveactivity", "apns-topic": "ke.co.cakecity.mobile.push-type.liveactivity",
                 "apns-priority": "10" if body["aps"]["event"] == "end" else "5", "apns-expiration": "0"},
        extensions={"timeout": httpx.Timeout(5).as_dict()})
    response = transport.handle_request(request)
    try:
        response.read()
        if response.status_code == 200:
            return "sent"
        if response.status_code == 410 or (response.status_code == 400 and response.json().get("reason")
                                           in ("BadDeviceToken", "DeviceTokenNotForTopic")):
            return "remove"
        return "retry"
    finally:
        response.close()


def dispatch(db, identity, transport, now):
    # Claim a short lease before releasing the connection for network I/O.
    lease = now + timedelta(seconds=45)
    claimed = db.execute(update(Activity).where(Activity.id == identity, Activity.next_check <= now)
                         .values(next_check=lease).execution_options(synchronize_session=False))
    db.commit()
    if not claimed.rowcount:
        return
    row = db.get(Activity, identity, populate_existing=True)
    if not row:
        return
    order = db.get(AppOrder, row.order_id)
    if (not order or order.customer_id != row.customer_id or utc(row.expires_at) <= now
            or not valid_session(db.get(RefreshToken, row.session_hash, populate_existing=True), row.customer_id, now)):
        db.delete(row)
        db.commit()
        return
    eta = arrival_fields(db, order)
    body = payload(order, eta, now)
    state = body["aps"]["event"] + ":" + order.state + ":" + str(eta.get("estimated_arrival_at", ""))[:16]
    final = body["aps"]["event"] == "end"
    if not final and row.last_state == state and row.sent_at and now - utc(row.sent_at) < timedelta(seconds=85):
        row.next_check = now + timedelta(seconds=15)
        db.commit()
        return
    encrypted = row.token
    db.commit()
    try:
        result = send(transport, cipher().decrypt(encrypted.encode()).decode(), body)
    except InvalidToken:
        result = "remove"
    except (httpx.HTTPError, ValueError, jwt.PyJWTError):
        result = "retry"
    # A token rotation, logout or newer lease wins over this response.
    where = (Activity.id == identity, Activity.token == encrypted, Activity.next_check == lease)
    if result == "remove" or (result == "sent" and final):
        db.execute(delete(Activity).where(*where))
    elif result == "sent":
        db.execute(update(Activity).where(*where).values(last_state=state, sent_at=now, next_check=now + timedelta(seconds=15)))
    else:
        db.execute(update(Activity).where(*where).values(next_check=now + timedelta(minutes=2)))
        logging.getLogger("cakecity.activities").warning("Live Activity delivery deferred")
    db.commit()


def drain(transport):
    with SessionLocal() as db:
        ids = list(db.scalars(select(Activity.id).where(Activity.next_check <= datetime.now(UTC))
                              .order_by(Activity.next_check).limit(50)))
        db.commit()
        for identity in ids:
            dispatch(db, identity, transport, datetime.now(UTC))


async def worker():
    with httpx.HTTPTransport(http1=False, http2=True) as transport:
        while True:
            try:
                await asyncio.to_thread(drain, transport)
            except Exception:
                logging.getLogger("cakecity.activities").warning("Live Activity check deferred")
            await asyncio.sleep(5)
