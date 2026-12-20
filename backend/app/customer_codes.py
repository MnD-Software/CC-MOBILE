"""Customer-facing labels. Never use these as authentication credentials."""
import re
import secrets
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .commerce_models import AppOrder
from .models import ClubIdentity


def club_identity(db, owner):
    row = db.get(ClubIdentity, owner)
    if row:
        return row
    for _ in range(6):
        try:
            with db.begin_nested():
                row = ClubIdentity(
                    customer_id=owner,
                    member_number=str(10_000_000 + secrets.randbelow(90_000_000)),
                    invite_code="".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(8)),
                )
                db.add(row)
                db.flush()
            return row
        except IntegrityError:
            # A simultaneous request for this customer may have won the insert.
            existing = db.get(ClubIdentity, owner)
            if existing:
                return existing
    raise HTTPException(503, "Club codes are temporarily unavailable.")


def invite_owner(db, code):
    raw = code.strip()
    compact = re.sub(r"[-\s]", "", raw).upper()
    if re.fullmatch(r"[A-HJ-NP-Z2-9]{8}", compact):
        return db.scalar(select(ClubIdentity.customer_id).where(ClubIdentity.invite_code == compact))
    try:
        return str(UUID(raw[3:] if raw[:3].upper() == "CC-" else raw))
    except ValueError:
        return None


def order_number(order):
    return f"CC{order.id:06d}"


def order_match(reference):
    if re.fullmatch(r"CC[0-9]{6,10}", reference):
        identity = int(reference[2:])
        if 0 < identity <= 2147483647 and reference == f"CC{identity:06d}":
            return AppOrder.id == identity
    return AppOrder.reference == reference
