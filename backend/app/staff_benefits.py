"""Verified employee benefits, reserved per cake and per Kenya calendar year."""
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, ForeignKey, Integer, String, select, update, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column, Session

from .db import Base, get_db
from .models import Customer
from .permissions import ROLE_PERMISSIONS, audit
from .routes_club import member

# A provisioned internal role is sufficient. Delivery logins can be contractors.
INTERNAL_ROLES = frozenset(ROLE_PERMISSIONS) - {"rider", "driver"}
# ':' is outside the accepted HR identifier alphabet. These records follow the
# live role even after a pause, so demotion cannot leave a permanent benefit.
ROLE_LINK = "role:"
ALLOWANCE, FIRST_RATE, ONGOING_RATE = 5, 25, 10

router = APIRouter(tags=["staff-benefits"])


class EmployeeBenefit(Base):
    __tablename__ = "employee_benefits"
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), primary_key=True)
    employee_id: Mapped[str] = mapped_column(String(80), unique=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class EmployeeBenefitUse(Base):
    __tablename__ = "employee_benefit_uses"
    order_id: Mapped[int] = mapped_column(ForeignKey("app_orders.id"), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id"), index=True)
    year: Mapped[int] = mapped_column(Integer)
    cakes: Mapped[int] = mapped_column(Integer)
    state: Mapped[str] = mapped_column(String(16), default="reserved")


def year_now():
    return (datetime.now(UTC) + timedelta(hours=3)).year


def _summary(role, row, year, used):
    linked = bool(row and not row.employee_id.startswith(ROLE_LINK))
    eligible = (linked or role in INTERNAL_ROLES) and (row is None or row.active)
    return {"eligible": eligible, "year": year, "remaining_25": max(0, ALLOWANCE - used) if eligible else 0,
            "annual_allowance": ALLOWANCE, "initial_percent": FIRST_RATE, "ongoing_percent": ONGOING_RATE,
            "employee_id": row.employee_id if linked else None, "active": bool(row and row.active) if row else eligible,
            "source": "employee" if linked else "role" if role in INTERNAL_ROLES else "none"}


def balances(db, accounts):
    if not accounts:
        return {}
    year = year_now()
    ids = [a.id for a in accounts]
    links = {row.customer_id: row for row in db.scalars(select(EmployeeBenefit).where(
        EmployeeBenefit.customer_id.in_(ids)))}
    usage = dict(db.execute(select(EmployeeBenefitUse.customer_id, func.sum(EmployeeBenefitUse.cakes)).where(
        EmployeeBenefitUse.customer_id.in_(ids), EmployeeBenefitUse.year == year,
        EmployeeBenefitUse.state.in_(["reserved", "used"])).group_by(EmployeeBenefitUse.customer_id)).all())
    return {a.id: _summary(a.role, links.get(a.id), year, usage.get(a.id, 0)) for a in accounts}


def balance(db, customer_id):
    account = db.get(Customer, customer_id)
    if not account:
        return _summary(None, None, year_now(), 0)
    return balances(db, [account])[customer_id]


@router.get("/v1/account/staff-benefit")
def overview(actor=Depends(member), db: Session = Depends(get_db)):
    return balance(db, actor.id)


class Enrollment(BaseModel):
    employee_id: str | None = Field(default=None, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9._/-]+$")
    active: bool = True


@router.put("/v1/admin/staff-benefits/{customer_id}")
def enroll(customer_id: str, data: Enrollment, actor=Depends(member), db: Session = Depends(get_db)):
    if actor.role not in {"admin", "ecommerce_manager"}:
        raise HTTPException(403, "Employee benefit administration required")
    if data.employee_id is None and "active" not in data.model_fields_set:
        raise HTTPException(422, "Choose the benefit status")
    lock(db, customer_id)
    account = db.get(Customer, customer_id)
    if not account:
        raise HTTPException(404, "Account not found")
    row = db.get(EmployeeBenefit, customer_id)
    identifier = data.employee_id or (row.employee_id if row else None)
    if not identifier:
        if account.role not in INTERNAL_ROLES:
            raise HTTPException(422, "Enter a verified employee ID for this account")
        identifier = ROLE_LINK + customer_id
    if not row:
        row = EmployeeBenefit(customer_id=customer_id)
        db.add(row)
    row.employee_id, row.active = identifier, data.active
    audit(db, actor.id, "employee.benefit_updated", customer_id, active=data.active)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Employee ID is already linked to another account") from exc
    return balance(db, customer_id)


def lock(db, customer_id):
    # Serialize all placements for this employee on both SQLite and PostgreSQL.
    # Role-based staff may have no enrollment row yet. The account always exists.
    db.execute(update(Customer).where(Customer.id == customer_id).values(role=Customer.role))


def calculate(db, customer_id, lines):
    info = balance(db, customer_id)
    if not info["eligible"]:
        return None
    from .commerce_models import AppProduct
    from .product_rules import whole_cake
    units = sorted((line["unit_minor"] for line in lines
                    if whole_cake(db.get(AppProduct, line["product_id"]))
                    for _ in range(line["quantity"])), reverse=True)
    if not units:
        return None
    high = min(len(units), info["remaining_25"])
    return {"year": info["year"], "cakes_25": high, "cakes_10": len(units) - high,
            "discount_minor": sum(price * (FIRST_RATE if i < high else ONGOING_RATE) // 100 for i, price in enumerate(units))}


def reserve(db, order):
    benefit = order.snapshot.get("staff_benefit")
    if benefit and not order.snapshot.get("payment_test"):
        db.add(EmployeeBenefitUse(order_id=order.id, customer_id=order.customer_id,
                                 year=benefit["year"], cakes=benefit["cakes_25"], state="reserved"))


def transition(db, order, paid):
    row = db.get(EmployeeBenefitUse, order.id)
    if row and row.state == "reserved":
        row.state = "used" if paid else "released"
