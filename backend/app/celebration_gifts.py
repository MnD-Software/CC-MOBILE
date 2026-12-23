"""Private order keepsakes and staff-issued, account-bound gift vouchers."""
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from html import escape

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import DateTime, ForeignKey, String, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .commerce_models import AppCoupon, AppOrder
from .db import Base, get_db
from .experience import owned, permit, utc
from .models import Customer
from .notifications import enqueue
from .permissions import audit
from .promotions import PromotionRule
from .routes_club import member

router = APIRouter(tags=["gifting"])


class Surprise(Base):
    __tablename__ = "cake_surprises"
    order_id: Mapped[int] = mapped_column(ForeignKey("app_orders.id"), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    digest: Mapped[str] = mapped_column(String(64), unique=True)
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True))


def shareable(order):
    return (order and order.paid_at and order.payment_state == "completed"
            and ((order.channel == "app" and not order.snapshot.get("payment_test"))
                 or (order.channel == "app_test" and order.snapshot.get("review_checkout")))
            and order.state not in {"cancelled", "payment_failed"}
            and (order.snapshot.get("checkout", {}).get("gift_message") or "").strip())


@router.post("/v1/experience/orders/{reference}/surprise")
def create_link(reference: str, actor=Depends(member), db: Session = Depends(get_db)):
    order = owned(db, actor, reference)
    if not shareable(order):
        raise HTTPException(409, "Choose a paid gift order with a personal message.")
    token = secrets.token_urlsafe(24)
    db.merge(Surprise(order_id=order.id, customer_id=actor.id,
                      digest=hashlib.sha256(token.encode()).hexdigest(),
                      expires=datetime.now(UTC) + timedelta(days=7)))
    db.commit()
    return {"path": "/v1/surprise/" + token}


@router.delete("/v1/experience/orders/{reference}/surprise", status_code=204)
def revoke(reference: str, actor=Depends(member), db: Session = Depends(get_db)):
    row = db.get(Surprise, owned(db, actor, reference).id)
    if row:
        db.delete(row)
        db.commit()


@router.get("/v1/surprise/{token}", response_class=HTMLResponse)
def reveal(token: str, db: Session = Depends(get_db)):
    link = db.scalar(select(Surprise).where(Surprise.digest == hashlib.sha256(token.encode()).hexdigest()))
    order = db.get(AppOrder, link.order_id) if link and utc(link.expires) > datetime.now(UTC) else None
    if not shareable(order):
        raise HTTPException(404, "This surprise is no longer available.")
    message = escape(order.snapshot["checkout"]["gift_message"])
    return HTMLResponse(f"""<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>A Cake City surprise</title>
    <style>body{{margin:0;display:grid;place-items:center;min-height:100svh;background:#fff0f6;color:#381728;
    font:17px system-ui}}main{{background:white;border-radius:24px;width:min(76%,460px);padding:32px;
    text-align:center;box-shadow:0 18px 65px #9013551a}}h1{{font:italic 34px Georgia;color:#a70059}}
    p{{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}}b{{color:#c20069}}</style>
    <main><b>Cake City</b><h1>A little joy for you</h1><p>{message}</p>♡</main></html>""",
        headers={"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
                 "X-Robots-Tag": "noindex, nofollow", "Content-Security-Policy":
                 "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"})


class GiftInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    kes: int = Field(strict=True, ge=1, le=100000)
    reference: str = Field(pattern=r"^[A-Za-z0-9_-]{4,50}$")


@router.post("/v1/admin/gift-cards")
def issue_gift(data: GiftInput, actor=Depends(member), db: Session = Depends(get_db)):
    permit(actor, {"admin"})
    recipient = db.scalar(select(Customer).where(Customer.email == str(data.email).casefold(),
                                                  Customer.role == "customer"))
    if not recipient:
        raise HTTPException(404, "Choose a registered customer email.")
    # The same authorisation reference must never create credit twice, even on retry.
    code = "gift-" + hashlib.sha256(data.reference.casefold().encode()).hexdigest()[:24]
    amount = data.kes * 100
    if not db.get(AppCoupon, code):
        try:
            db.add(AppCoupon(code=code, customer_id=recipient.id, amount_minor=amount,
                             minimum_minor=amount, usage_limit=1))
            db.flush()
            db.add(PromotionRule(code=code, payload={"title": "Cake City gift card",
                   "description": "Single use on cakes. Spend at least the full gift value."}))
            audit(db, actor.id, "gift_card.issued", code, amount_minor=amount, recipient=recipient.id)
            enqueue(db, recipient.id, code, "gift_card", "A gift from Cake City",
                    f"Your KES {data.kes:,} gift card is available in checkout.", {"url": "/cart"}, remote=False)
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "Check the gift reference before retrying.") from None
    row = db.get(AppCoupon, code)
    if row.customer_id != recipient.id or row.amount_minor != amount:
        raise HTTPException(409, "This gift reference was used for a different issue.")
    return {"issued": True, "kes": data.kes}
