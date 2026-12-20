"""Configurable rewards and consented loyalty automation using the existing ledger."""
from datetime import UTC, datetime, timedelta
from calendar import monthrange
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import Integer, String, select, func
from sqlalchemy.orm import Mapped, mapped_column, Session

from .db import Base, get_db
from .commerce_models import AppPolicy, AppCoupon, AppOrder
from .models import Customer, ClubOrder, ClubEntry, ClubProfile
from .routes_club import member, account

router = APIRouter(tags=["loyalty-program"])


class BonusWindow(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    starts_at: datetime
    ends_at: datetime
    multiplier: int = Field(default=2, ge=2, le=5)

    @model_validator(mode="after")
    def schedule(self):
        if not self.starts_at.tzinfo or not self.ends_at.tzinfo or self.ends_at <= self.starts_at:
            raise ValueError("Choose timezone-aware start and end times")
        return self


class Program(BaseModel):
    automatic_birthdays: bool = True
    birthday_reward_product_id: int | None = Field(default=None, gt=0)
    reminders: bool = True
    inactive_days: int = Field(default=60, ge=7, le=365)
    reminder_cooldown_days: int = Field(default=14, ge=7, le=90)
    referral_points: int = Field(default=50, ge=1, le=1000)
    referral_minimum_kes: int = Field(default=2000, ge=1)
    referral_annual_limit: int = Field(default=10, ge=1, le=100)
    bonus_windows: list[BonusWindow] = Field(default_factory=list, max_length=30)
    stamps_enabled: bool = False
    stamps_target: int = Field(default=10, ge=2, le=100)
    stamp_minimum_kes: int = Field(default=1000, ge=1)
    stamp_reward_minor: int = Field(default=10000, ge=100, le=10000000)
    stamp_reward_product_id: int | None = Field(default=None, gt=0)


class LoyaltyAccrual(Base):
    __tablename__ = "loyalty_accruals"
    order_id: Mapped[str] = mapped_column(String(80), primary_key=True)
    multiplier: Mapped[int] = mapped_column(Integer, default=1)
    stamp: Mapped[int] = mapped_column(Integer, default=0)


class CounterPurchase(BaseModel):
    barcode: str = Field(min_length=8, max_length=26)
    reference: str = Field(min_length=8, max_length=80)


@router.post("/v1/admin/club/counter/reconcile")
async def counter_purchase(body: CounterPurchase, actor=Depends(member), db: Session = Depends(get_db)):
    if actor.role not in {"admin", "staff", "ecommerce_manager", "branch_manager", "sales"}:
        raise HTTPException(403, "Counter access required")
    from .routes_club import branch_lookup, BranchLookup, OrderEvent, apply_order_event
    identity = (await branch_lookup(BranchLookup(barcode=body.barcode), actor, db))["member_id"]
    from .customer_codes import order_match
    order = db.scalar(select(AppOrder).where(order_match(body.reference)))
    if not order or order.customer_id != identity or order.payment_state != "completed" or order.channel != "app" or order.environment != "live":
        raise HTTPException(409, "Use a verified paid app order belonging to this member")
    return apply_order_event(OrderEvent(event_id="counter-"+order.reference, order_id=order.reference,
        customer_id=identity, paid_minor=order.subtotal_minor-order.discount_minor), db)


def program(db):
    row = db.get(AppPolicy, "loyalty-program")
    return Program.model_validate(row.payload if row else {})


def manager(actor=Depends(member)):
    if actor.role not in {"admin", "ecommerce_manager", "marketing_manager"}:
        raise HTTPException(403, "Loyalty management access required")
    return actor


@router.get("/v1/admin/loyalty-program")
def read_program(actor=Depends(manager), db: Session = Depends(get_db)):
    return program(db)


@router.put("/v1/admin/loyalty-program")
def configure(data: Program, actor=Depends(manager), db: Session = Depends(get_db)):
    from .odoo_loyalty import local_mutation_guard
    local_mutation_guard()
    for product_id in [data.stamp_reward_product_id, data.birthday_reward_product_id]:
        from .commerce_models import AppProduct
        if product_id and not db.get(AppProduct, product_id):
            raise HTTPException(422, "Choose an existing reward product")
    row = db.get(AppPolicy, "loyalty-program")
    if not row:
        row = AppPolicy(id="loyalty-program")
        db.add(row)
    row.payload = data.model_dump(mode="json")
    from .permissions import audit
    audit(db, actor.id, "loyalty.program_updated", "loyalty-program")
    db.commit()
    return data


def multiplier(db, order_id):
    saved = db.get(LoyaltyAccrual, order_id)
    if saved:
        return saved.multiplier
    now = datetime.now(UTC)
    # Payment time, never delayed webhook arrival, determines eligibility.
    order = db.scalar(select(AppOrder).where(AppOrder.reference == order_id))
    at = order.paid_at if order and order.paid_at else now
    if at.tzinfo is None:
        at = at.replace(tzinfo=UTC)
    factor = max([1] + [w.multiplier for w in program(db).bonus_windows if w.starts_at <= at < w.ends_at])
    # External historic events lack a trustworthy payment timestamp; do not bonus them.
    existing = db.get(ClubOrder, order_id)
    if existing or not order or order.channel == "app_test":
        factor = 1
    cfg = program(db)
    stamp = int(not existing and cfg.stamps_enabled and bool(order) and order.channel == "app" and
                order.environment == "live" and order.subtotal_minor-order.discount_minor >= cfg.stamp_minimum_kes*100)
    db.add(LoyaltyAccrual(order_id=order_id, multiplier=factor, stamp=stamp))
    return factor


def stamp_progress(db, customer_id):
    cfg = program(db)
    count = db.scalar(select(func.count()).select_from(ClubOrder).join(LoyaltyAccrual, LoyaltyAccrual.order_id == ClubOrder.order_id).where(
        ClubOrder.customer_id == customer_id, ClubOrder.refunded_minor == 0,
        LoyaltyAccrual.stamp == 1)) or 0
    return {"enabled": cfg.stamps_enabled, "stamps": count % cfg.stamps_target,
            "target": cfg.stamps_target, "completed_cards": count // cfg.stamps_target,
            "reward_minor": cfg.stamp_reward_minor}


@router.get("/v1/club/program")
def customer_program(actor=Depends(member), db: Session = Depends(get_db)):
    from .odoo_loyalty import authoritative
    now = datetime.now(UTC)
    return {"managed_by_odoo": authoritative(), "stamps": stamp_progress(db, actor.id),
            "bonus_windows": [w.model_dump(mode="json") for w in program(db).bonus_windows if w.ends_at > now]}


def stamp_rewards(db, customer_id):
    cfg = program(db)
    if not cfg.stamps_enabled:
        return
    progress = stamp_progress(db, customer_id)
    from .promotions import PromotionRule
    for number in range(1, progress["completed_cards"] + 1):
        code = f"stamp-{customer_id}-{number}"
        if not db.get(AppCoupon, code):
            db.add(AppCoupon(code=code, customer_id=customer_id, amount_minor=cfg.stamp_reward_minor,
                             usage_limit=1, expires_at=datetime.now(UTC)+timedelta(days=90)))
            db.flush()
            db.add(PromotionRule(code=code, payload={"title": "Your completed stamp card reward",
                "product_ids": [cfg.stamp_reward_product_id] if cfg.stamp_reward_product_id else []}))
        else:
            db.get(AppCoupon, code).enabled = True
    # Fully refunded purchases remove progress and disable unspent excess rewards.
    for row in db.scalars(select(AppCoupon).where(AppCoupon.customer_id == customer_id,
                                                  AppCoupon.code.like(f"stamp-{customer_id}-%"))):
        if int(row.code.rsplit("-", 1)[1]) > progress["completed_cards"]:
            row.enabled = False


def birthday_product_reward(db, customer_id, year):
    product_id = program(db).birthday_reward_product_id
    if not product_id:
        return
    from .promotions import PromotionRule
    code = f"birthdaycake-{customer_id}-{year}"
    if not db.get(AppCoupon, code):
        db.add(AppCoupon(code=code, customer_id=customer_id, amount_minor=0,
                         usage_limit=1, expires_at=datetime.now(UTC)+timedelta(days=7)))
        db.flush()
        db.add(PromotionRule(code=code, payload={"title": "Your birthday cake treat", "product_ids": [product_id],
            "discount_type": "percentage", "percentage_bps": 10000, "single_unit": True}))


def automate(db):
    from .odoo_loyalty import authoritative
    if authoritative():
        return 0
    from .routes_club_benefits import claim_birthday, local_today
    from .marketing_crm import MarketingConsent
    from .notification_models import AccountNotification
    from .notifications import enqueue
    cfg = program(db)
    today = local_today()
    count = 0
    for person in db.scalars(select(Customer).where(Customer.role != "corporate_client").order_by(Customer.id)):
        # Awarding an earned birthday benefit does not require marketing consent.
        profile = db.get(ClubProfile, person.id)
        birthday_today = bool(profile and profile.birthday_month == today.month and profile.birthday_day and
                              min(profile.birthday_day, monthrange(today.year, today.month)[1]) == today.day)
        if cfg.automatic_birthdays and birthday_today:
            try:
                result = claim_birthday(person, db)
            except HTTPException as error:
                if error.status_code != 409:
                    raise
            else:
                if result.get("status") == "awarded":
                    enqueue(db, person.id, f"birthday-notice:{person.id}:{today.year}", "loyalty_reward",
                            "Happy birthday!", f"Your {result['points']} birthday points are ready in Club.",
                            {"url": "/rewards"})
                    count += 1
        consent = db.get(MarketingConsent, person.id)
        if not cfg.reminders or not consent or not consent.enabled:
            continue
        for window in cfg.bonus_windows:
            if window.starts_at <= datetime.now(UTC) < window.ends_at:
                enqueue(db, person.id, f"bonus:{person.id}:{window.starts_at.isoformat()}", "loyalty_bonus",
                    window.name, f"Earn {window.multiplier}x points on qualifying purchases before this offer ends.",
                    {"url": "/rewards", "marketing": True})
        recent = db.scalar(select(AccountNotification.id).where(AccountNotification.customer_id == person.id,
            AccountNotification.kind == "loyalty_reminder",
            AccountNotification.created_at >= datetime.now(UTC)-timedelta(days=cfg.reminder_cooldown_days)))
        if recent:
            continue
        value = account(db, person.id)
        progress = stamp_progress(db, person.id)
        body = None
        if cfg.stamps_enabled and 0 < progress["stamps"] < cfg.stamps_target:
            body = f"{person.first_name}, you're {cfg.stamps_target-progress['stamps']} stamps away from your next reward."
        elif value.points:
            body = f"{person.first_name}, you have {value.points} points waiting in Cake City Club."
        last = db.scalar(select(func.max(AppOrder.paid_at)).where(AppOrder.customer_id == person.id,
            AppOrder.channel == "app", AppOrder.payment_state == "completed"))
        if last and (datetime.now(UTC)-(last.replace(tzinfo=UTC) if last.tzinfo is None else last)).days >= cfg.inactive_days:
            body = f"{person.first_name}, we'd love to bake for your next celebration. Explore Cake City."
        if body:
            enqueue(db, person.id, f"loyalty-reminder:{person.id}:{today.isoformat()}", "loyalty_reminder",
                    "A little closer to your next treat", body, {"url": "/rewards", "marketing": True})
            count += 1
    db.commit()
    return count
