"""Paid, single-use gifts. Never create credit from a client return URL."""
from datetime import UTC, datetime, timedelta
from urllib.parse import urlsplit
from uuid import UUID
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import DateTime, ForeignKey, String, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column, relationship

from .app_commerce import digest
from .commerce_models import AppCoupon, AppPolicy
from .config import get_settings
from .db import Base, get_db
from .models import Customer
from .notifications import enqueue
from .permissions import audit
from .pesapal import PREFIX, Provider, account, configured, public_url
from .promotions import PromotionRule
from .routes_club import member

router = APIRouter(prefix="/v1/account/gift-cards", tags=["gifting"])


DEFAULT_STYLE = "berry-gold-heart"
GiftStyle = Annotated[str, Field(pattern=r"^(berry|ocean|jade|violet)-(gold|silver)-(heart|star|bloom)$")]


class GiftDesign(Base):
    """An optional companion record keeps existing purchases and payment identifiers intact."""
    __tablename__ = "gift_designs"
    reference: Mapped[str] = mapped_column(ForeignKey("gift_purchases.reference", ondelete="CASCADE"), primary_key=True)
    style: Mapped[str] = mapped_column(String(24))


class GiftSchedule(Base):
    """Optional, so existing purchases keep their original delivery semantics."""
    __tablename__ = "gift_schedules"
    reference: Mapped[str] = mapped_column(ForeignKey("gift_purchases.reference", ondelete="CASCADE"), primary_key=True)
    deliver_at: Mapped[str] = mapped_column(String(40))


def delivery_time(value):
    return value.astimezone(UTC).isoformat() if value else None


def schedule_gift(gift, value):
    if value is None:
        return
    now = datetime.now(UTC)
    if not now < value <= now + timedelta(days=366):
        raise HTTPException(422, "Choose a future delivery time within one year.")
    gift.schedule = GiftSchedule(deliver_at=delivery_time(value))


def gift_rule(gift):
    rule = {"title": "Cake City gift card", "description": gift.message or "A little joy for you"}
    if gift.deliver_at:
        rule["starts_at"] = gift.deliver_at
    return PromotionRule(code=("gift-test-" if gift.account_id == "isolated-preview" else "gift-paid-")
                          + gift.reference[5:], payload=rule)


class GiftPurchase(Base):
    __tablename__ = "gift_purchases"
    reference: Mapped[str] = mapped_column(String(40), primary_key=True)
    sender: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    recipient: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    recipient_hint: Mapped[str] = mapped_column(String(320))
    kes: Mapped[int]
    message: Mapped[str] = mapped_column(String(160))
    account_id: Mapped[str] = mapped_column(String(100))
    fingerprint: Mapped[str] = mapped_column(String(64))
    tracking: Mapped[str | None] = mapped_column(String(36), unique=True)
    url: Mapped[str | None] = mapped_column(String(2048))
    state: Mapped[str] = mapped_column(String(16), default="creating")
    schedule: Mapped[GiftSchedule | None] = relationship(lazy="joined", cascade="all, delete-orphan")
    design: Mapped[GiftDesign | None] = relationship(lazy="selectin", cascade="all, delete-orphan")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(UTC))


    @property
    def deliver_at(self):
        return self.schedule.deliver_at if self.schedule else None

    @property
    def waiting(self):
        return bool(self.deliver_at and datetime.fromisoformat(self.deliver_at) > datetime.now(UTC))

    @property
    def gift_style(self):
        return self.design.style if self.design else DEFAULT_STYLE


class Purchase(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: EmailStr
    kes: int = Field(strict=True, ge=1, le=100000)
    message: str = Field(default="", max_length=160)
    gift_style: GiftStyle = DEFAULT_STYLE
    deliver_at: AwareDatetime | None = None
    request_id: UUID


def available(db):
    settings = get_settings()
    policy = db.get(AppPolicy, "checkout")
    return bool(not settings.hosted_test_checkout_enabled and not settings.beta_sandbox_only
                and policy and policy.payload.get("enabled") and policy.payload.get("pricing_confirmed")
                and configured() and account()["environment"] == "live")


def view(gift, can_pay):
    state = "scheduled" if gift.state == "completed" and gift.waiting else gift.state
    return {"deliver_at": gift.deliver_at, "gift_style": gift.gift_style, "reference": gift.reference, "recipient_hint": gift.recipient_hint, "state": state, "kes": gift.kes,
            "payment_url": gift.url if can_pay and gift.state == "pending" else None}


@router.get("")
def history(actor=Depends(member), db: Session = Depends(get_db)):
    ready = actor.role == "customer" and available(db)
    rows = db.scalars(select(GiftPurchase).where(GiftPurchase.sender == actor.id)
                      .order_by(GiftPurchase.created.desc()).limit(30))
    return {"scheduling": True, "enabled": ready, "purchases": [view(g, ready) for g in rows]}


@router.post("")
async def buy(data: Purchase, actor=Depends(member), db: Session = Depends(get_db)):
    from .customer_lifecycle import ClosedAccount
    if actor.role != "customer" or not available(db):
        raise HTTPException(409, "Gift purchases are currently unavailable.")
    reference = "GIFT-" + digest([actor.id, str(data.request_id)])[:32]
    sender = db.scalar(select(Customer).where(Customer.id == actor.id).with_for_update())
    recipient = db.scalar(select(Customer).where(Customer.email == str(data.email).casefold(),
                                                  Customer.role == "customer"))
    if (not recipient or recipient.id == actor.id or db.get(ClosedAccount, recipient.id)
            or db.get(ClosedAccount, sender.id)):
        raise HTTPException(422, "Use another registered Cake City customer’s email.")
    gift = db.get(GiftPurchase, reference)
    if gift:
        if gift.deliver_at != delivery_time(data.deliver_at) or (gift.kes, gift.recipient, gift.message, gift.gift_style) != (data.kes, recipient.id, data.message, data.gift_style):
            raise HTTPException(409, "Review your existing gift before trying again.")
        return view(gift, True)
    gift = GiftPurchase(reference=reference, sender=actor.id, recipient=recipient.id,
                        recipient_hint=recipient.email[:1]+"***@"+recipient.email.split("@")[-1],
                        kes=data.kes, message=data.message, account_id=get_settings().pesapal_account_id,
                        fingerprint=digest(account()["consumer_key"]))
    schedule_gift(gift, data.deliver_at)
    gift.design = GiftDesign(style=data.gift_style)
    db.add(gift)
    try:
        db.commit()  # Claim the request before the non-idempotent provider call.
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Check your recent gifts before trying again.") from None
    submitted = False
    try:
        provider = Provider(gift.account_id)
        notification = await provider.notification_id()
        submitted = True
        result = await provider.call("POST", "/Transactions/SubmitOrderRequest", {
            "id": reference, "currency": "KES", "amount": gift.kes, "description": "Cake City gift card",
            "notification_id": notification, "callback_url": public_url() + PREFIX + "/return",
            "cancellation_url": public_url() + PREFIX + "/return",
            "billing_address": {"email_address": sender.email, "first_name": sender.first_name,
                                "last_name": sender.last_name}})
        tracking = str(UUID(str(result["order_tracking_id"])))
        link = urlsplit(result["redirect_url"])
        if (result.get("merchant_reference") != reference or link.scheme != "https"
                or link.hostname != "pay.pesapal.com" or link.username or link.password
                or link.port not in (443, None) or len(result["redirect_url"]) > 2048):
            raise ValueError()
        db.execute(update(GiftPurchase).where(GiftPurchase.reference == reference,
                   GiftPurchase.state == "creating").values(state="pending", tracking=tracking, url=result["redirect_url"]))
        db.commit()
        db.refresh(gift)
    except (ValueError, TypeError, KeyError, HTTPException, IntegrityError):
        db.rollback()
        db.execute(update(GiftPurchase).where(GiftPurchase.reference == reference,
                   GiftPurchase.state == "creating").values(state="uncertain" if submitted else "failed"))
        db.commit()
        db.refresh(gift)
    return view(gift, True)


async def reconcile_gift(db, reference, tracking):
    from .routes_pesapal import paid_amount
    from .customer_lifecycle import ClosedAccount
    gift = db.get(GiftPurchase, reference)
    if not gift:
        raise HTTPException(404, "Gift not found.")
    profile = account(gift.account_id)
    if (profile["environment"] != "live" or digest(profile["consumer_key"]) != gift.fingerprint
            or (gift.tracking and tracking != gift.tracking)):
        raise HTTPException(409, "Gift payment details do not match.")
    result = await Provider(gift.account_id).call("GET", "/Transactions/GetTransactionStatus",
                                                   params={"orderTrackingId": tracking})
    if result.get("merchant_reference") != reference:
        raise HTTPException(409, "Gift reference does not match.")
    state = {"1": "completed", "2": "failed", "3": "reversed"}.get(str(result.get("status_code")))
    if not state:
        db.refresh(gift)
        return gift
    if result.get("currency") != "KES" or paid_amount(result.get("amount")) != gift.kes * 100:
        raise HTTPException(409, "Gift amount or currency does not match.")
    # Serialize duplicate IPNs and a simultaneous in-app verification on SQLite and Postgres.
    db.execute(update(GiftPurchase).where(GiftPurchase.reference == reference).values(reference=reference))
    db.refresh(gift)
    if gift.tracking and gift.tracking != tracking:
        raise HTTPException(409, "Gift tracking does not match.")
    if gift.state in (state, "reversed") or (gift.state == "completed" and state == "failed"):
        db.commit()
        return gift
    code = "gift-paid-" + reference[5:]
    if state == "completed":
        recipient = db.scalar(select(Customer).where(Customer.id == gift.recipient).with_for_update())
        if not recipient or db.get(ClosedAccount, gift.recipient):
            state = "review"
        else:
            db.add(AppCoupon(code=code, customer_id=gift.recipient, amount_minor=gift.kes*100,
                             minimum_minor=gift.kes*100, usage_limit=1))
            db.flush()
            db.add(gift_rule(gift))
            if not gift.waiting:
                enqueue(db, gift.recipient, code, "gift_card", "You received a Cake City gift card",
                        f"Use your KES {gift.kes:,} gift in Club.", {"url": "/loyalty"}, remote=False)
    elif state == "reversed":
        coupon = db.get(AppCoupon, code)
        if coupon:
            coupon.enabled = False
            if coupon.uses or coupon.reserved:
                audit(db, gift.sender, "gift_card.reversal_review", reference)
    gift.tracking, gift.state, gift.url = tracking, state, None
    audit(db, gift.sender, "gift_card." + state, reference, amount_minor=gift.kes*100)
    db.commit()
    return gift


@router.post("/{reference}/verify")
async def verify(reference: str, actor=Depends(member), db: Session = Depends(get_db)):
    gift = db.get(GiftPurchase, reference)
    if not gift or gift.sender != actor.id:
        raise HTTPException(404, "Gift not found.")
    if gift.tracking and gift.state == "pending":
        gift = await reconcile_gift(db, reference, gift.tracking)
    return view(gift, available(db))
