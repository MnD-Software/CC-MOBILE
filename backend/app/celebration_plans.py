"""User-requested reorder reminders. No price, payment or recipient is copied."""
from calendar import monthrange
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import Date, ForeignKey, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .commerce_models import AppOrder
from .db import Base, get_db
from .experience import owned
from .marketing_crm import MarketingConsent
from .models import Celebration
from .notifications import enqueue
from .routes_club import member
from .routes_club_benefits import local_today

router = APIRouter(prefix="/v1/experience", tags=["celebrations"])


class RepeatPlan(Base):
    __tablename__ = "cake_repeat_plans"
    order_id: Mapped[int] = mapped_column(ForeignKey("app_orders.id"), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    start: Mapped[date] = mapped_column(Date)
    frequency: Mapped[str] = mapped_column(String(10))


class Schedule(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start: date
    frequency: Literal["once", "weekly", "monthly", "yearly"]


def anniversary(year, month, day):
    return date(year, month, min(day, monthrange(year, month)[1]))


def occurrence(plan, today):
    """Anchor to the original day even after February or a short month."""
    start = plan.start
    if start >= today or plan.frequency == "once":
        return start
    if plan.frequency == "weekly":
        return today + timedelta(days=(start.weekday() - today.weekday()) % 7)
    if plan.frequency == "yearly":
        target = anniversary(today.year, start.month, start.day)
        return target if target >= today else anniversary(today.year + 1, start.month, start.day)
    target = anniversary(today.year, today.month, start.day)
    if target >= today:
        return target
    return anniversary(today.year + (today.month == 12), today.month % 12 + 1, start.day)


def eligible(order):
    return (order.state == "completed" and order.payment_state == "completed" and order.paid_at is not None
            and ((order.channel == "app" and not order.snapshot.get("payment_test"))
                 or (order.channel == "app_test" and order.snapshot.get("review_checkout"))))


def plans(db, owner=None):
    query = select(RepeatPlan, AppOrder).join(AppOrder, RepeatPlan.order_id == AppOrder.id).where(
        RepeatPlan.customer_id == AppOrder.customer_id)
    if owner:
        query = query.where(RepeatPlan.customer_id == owner)
    for plan, order in db.execute(query.where(AppOrder.state == "completed",
                                              AppOrder.payment_state == "completed")):
        if eligible(order):
            yield plan, order


@router.get("/plans")
def list_plans(actor=Depends(member), db: Session = Depends(get_db)):
    today = local_today()
    result = [{"reference": order.reference, "frequency": plan.frequency,
               "start": plan.start, "next": occurrence(plan, today),
               "name": next((line["name"] for line in order.snapshot["lines"]), "Cake order")}
              for plan, order in plans(db, actor.id)]
    return sorted(result, key=lambda item: item["next"])


@router.put("/orders/{reference}/plan")
def schedule(reference: str, data: Schedule, actor=Depends(member), db: Session = Depends(get_db)):
    order = owned(db, actor, reference)
    if not eligible(order):
        raise HTTPException(409, "Choose a completed cake order.")
    today = local_today()
    if not today < data.start <= today + timedelta(days=730):
        raise HTTPException(422, "Choose a reminder from tomorrow through the next two years.")
    db.merge(RepeatPlan(order_id=order.id, customer_id=actor.id, **data.model_dump()))
    db.commit()
    return data


@router.delete("/orders/{reference}/plan", status_code=204)
def cancel(reference: str, actor=Depends(member), db: Session = Depends(get_db)):
    plan = db.get(RepeatPlan, owned(db, actor, reference).id)
    if plan:
        db.delete(plan)
        db.commit()


def reminders(db, owner=None):
    # These reminders live in the app. Do not expose names on the lock screen.
    today = local_today()
    for plan, order in plans(db, owner):
        if occurrence(plan, today) == today:
            enqueue(db, plan.customer_id, f"repeat:{order.id}:{today}", "repeat_reminder",
                    "Ready for another cake?", "Review current prices and choose a fresh delivery date.",
                    {"reference": order.reference}, remote=False)
    from .loyalty_program import program
    if program(db).reminders:
        events = select(Celebration).join(
                MarketingConsent, MarketingConsent.customer_id == Celebration.customer_id
        ).where(MarketingConsent.enabled.is_(True), Celebration.occasion.in_(["birthday", "anniversary"]))
        if owner:
            events = events.where(Celebration.customer_id == owner)
        for event in db.scalars(events):
            for lead in (7, 2):
                target = today + timedelta(days=lead)
                if anniversary(target.year, event.month, event.day) == target:
                    enqueue(db, event.customer_id, f"occasion:{event.id}:{target}:{lead}",
                            "occasion_reminder", f"{event.name}’s {event.occasion} is coming up",
                            f"{lead} days to go. Pick a cake for the celebration.",
                            {"url": "/account/moments", "marketing": True}, remote=False)
    db.commit()


@router.post("/plans/check", status_code=204)
def check_reminders(actor=Depends(member), db: Session = Depends(get_db)):
    # App-open fallback on sleeping hosts. The worker uses the same unique keys.
    from sqlalchemy.exc import IntegrityError
    from .marketing_crm import recover
    recover(db, actor.id)
    try:
        reminders(db, actor.id)
    except IntegrityError:
        db.rollback()
