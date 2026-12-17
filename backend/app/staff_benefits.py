"""Verified employee benefits, reserved per cake and per Kenya calendar year."""
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, ForeignKey, Integer, String, select, update, func
from sqlalchemy.orm import Mapped, mapped_column, Session

from .db import Base, get_db
from .models import Customer
from .routes_club import member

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


def balance(db, customer_id):
    row = db.get(EmployeeBenefit, customer_id)
    used = db.scalar(select(func.coalesce(func.sum(EmployeeBenefitUse.cakes), 0)).where(
        EmployeeBenefitUse.customer_id == customer_id, EmployeeBenefitUse.year == year_now(),
        EmployeeBenefitUse.state.in_(["reserved", "used"])))
    return {"eligible": bool(row and row.active), "year": year_now(), "remaining_25": max(0, 5 - used),
            "annual_allowance": 5, "initial_percent": 25, "ongoing_percent": 10,
            "employee_id": row.employee_id if row else None}


@router.get("/v1/account/staff-benefit")
def overview(actor=Depends(member), db: Session = Depends(get_db)):
    return balance(db, actor.id)


class Enrollment(BaseModel):
    employee_id: str = Field(min_length=1, max_length=80, pattern=r"^[A-Za-z0-9._/-]+$")
    active: bool = True


@router.put("/v1/admin/staff-benefits/{customer_id}")
def enroll(customer_id: str, data: Enrollment, actor=Depends(member), db: Session = Depends(get_db)):
    if actor.role not in {"admin", "ecommerce_manager"}:
        raise HTTPException(403, "Employee benefit administration required")
    if not db.get(Customer, customer_id):
        raise HTTPException(404, "Account not found")
    conflict = db.scalar(select(EmployeeBenefit).where(EmployeeBenefit.employee_id == data.employee_id,
                                                       EmployeeBenefit.customer_id != customer_id))
    if conflict:
        raise HTTPException(409, "Employee ID is already linked to another account")
    row = db.get(EmployeeBenefit, customer_id)
    if not row:
        row = EmployeeBenefit(customer_id=customer_id)
        db.add(row)
    row.employee_id, row.active = data.employee_id, data.active
    from .permissions import audit
    audit(db, actor.id, "employee.benefit_updated", customer_id, employee_id=data.employee_id, active=data.active)
    db.commit()
    return balance(db, customer_id)


def lock(db, customer_id):
    # Serialize all placements for this employee on both SQLite and PostgreSQL.
    db.execute(update(EmployeeBenefit).where(EmployeeBenefit.customer_id == customer_id)
               .values(active=EmployeeBenefit.active))


def calculate(db, customer_id, lines):
    info = balance(db, customer_id)
    if not info["eligible"]:
        return None
    from .commerce_models import AppProduct
    from .product_rules import whole_cake
    units = sorted((line["unit_minor"] for line in lines
                    if whole_cake(db.get(AppProduct, line["product_id"]))
                    for _ in range(line["quantity"])), reverse=True)
    high = min(len(units), info["remaining_25"])
    return {"year": info["year"], "cakes_25": high, "cakes_10": len(units) - high,
            "discount_minor": sum(price * (25 if i < high else 10) // 100 for i, price in enumerate(units))}


def reserve(db, order):
    benefit = order.snapshot.get("staff_benefit")
    if benefit and not order.snapshot.get("payment_test"):
        db.add(EmployeeBenefitUse(order_id=order.id, customer_id=order.customer_id,
                                 year=benefit["year"], cakes=benefit["cakes_25"], state="reserved"))


def transition(db, order, paid):
    row = db.get(EmployeeBenefitUse, order.id)
    if row and row.state == "reserved":
        row.state = "used" if paid else "released"
