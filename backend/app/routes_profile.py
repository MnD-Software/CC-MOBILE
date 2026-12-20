"""Customer profile and verified sign-in email changes."""
import hmac
import re
import secrets
import smtplib
import unicodedata
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import get_settings
from .db import get_db
from .models import Customer, EmailChange, PasswordResetToken
from .password_recovery import deliver_email
from .permissions import audit
from .routes_club import member
from .schemas import CustomerResponse
from .security import customer_payload, verify_password

router = APIRouter(prefix="/v1/account", tags=["customer-profile"])


class RequestCode(BaseModel):
    email: EmailStr
    password: SecretStr = Field(min_length=1, max_length=128)


class ConfirmEmail(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^[0-9]{6}$")


def code_digest(customer, email, code):
    # Bind a pending code to both the account and its current credentials.
    value = f"{customer.id}:{customer.password_hash}:{customer.email}:{email}:{code}"
    return hmac.new(get_settings().jwt_secret.encode(), value.encode(), "sha256").hexdigest()


@router.post("/email-code", status_code=204)
def request_email_code(data: RequestCode, customer: Customer = Depends(member), db: Session = Depends(get_db)):
    settings = get_settings()
    if not settings.password_recovery_enabled:
        raise HTTPException(503, "Email verification is unavailable. Your sign-in address has not changed.")
    if not verify_password(data.password.get_secret_value(), customer.password_hash):
        raise HTTPException(403, "Check your current password and try again.")
    email = str(data.email).lower()
    if db.scalar(select(Customer.id).where(Customer.email == email)):
        raise HTTPException(409, "This email is already in use.")
    now = datetime.now(UTC)
    pending = db.get(EmailChange, customer.id, with_for_update=True)
    if pending and pending.expires_at.replace(tzinfo=UTC) > now + timedelta(minutes=9):
        raise HTTPException(429, "Please wait a minute before requesting another code.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    if not pending:
        pending = EmailChange(customer_id=customer.id)
        db.add(pending)
    pending.email = email
    pending.digest = code_digest(customer, email, code)
    pending.expires_at = now + timedelta(minutes=10)
    pending.attempts = 0
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(429, "A code was just requested. Check your inbox.") from None
    message = EmailMessage()
    message["Subject"] = "Confirm your Cake City email"
    message["From"] = f"{settings.smtp_sender_name} <{settings.smtp_sender_email}>"
    message["To"] = email
    message.set_content(f"Your Cake City code is {code}. Enter it in Edit profile within 10 minutes.\n\n"
                        "Do not share it. If you did not request this change, ignore this message.")
    try:
        deliver_email(message)
    except (OSError, smtplib.SMTPException, ValueError, httpx.HTTPError):
        db.execute(delete(EmailChange).where(EmailChange.customer_id == customer.id,
                                              EmailChange.digest == code_digest(customer, email, code)))
        db.commit()
        raise HTTPException(503, "We couldn’t send a code. Please try again.") from None


def confirm_email(db, customer, change):
    email = str(change.email).lower()
    pending = db.get(EmailChange, customer.id, with_for_update=True)
    if not pending or pending.attempts >= 5 or pending.expires_at.replace(tzinfo=UTC) <= datetime.now(UTC):
        raise HTTPException(400, "Request a new email code to continue.")
    if pending.email != email or not hmac.compare_digest(pending.digest, code_digest(customer, email, change.code)):
        pending.attempts += 1
        db.commit()
        raise HTTPException(400, "Check the code sent to your new email.")
    db.delete(pending)
    db.execute(delete(PasswordResetToken).where(PasswordResetToken.customer_id == customer.id))
    return email


class ProfileInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    phone: str | None = Field(max_length=40)
    email_change: ConfirmEmail | None = None

    @field_validator("first_name", "last_name")
    @classmethod
    def readable_name(cls, value):
        if any(unicodedata.category(char).startswith("C") for char in value):
            raise ValueError("Enter a name without control characters")
        return value

    @field_validator("phone")
    @classmethod
    def contact_phone(cls, value):
        if not value:
            return None
        value = re.sub(r"\s", "", value)
        if not re.fullmatch(r"(?:\+?254|0)[17][0-9]{8}", value):
            raise ValueError("Enter a valid Kenyan phone number, or leave it blank")
        return value


@router.get("/profile", response_model=CustomerResponse)
def profile(response: Response, customer: Customer = Depends(member)):
    response.headers["Cache-Control"] = "private, no-store"
    return customer_payload(customer)


@router.put("/profile", response_model=CustomerResponse)
def update_profile(data: ProfileInput, response: Response, customer: Customer = Depends(member), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "private, no-store"
    changes = data.model_dump(exclude={"email_change"})
    if data.email_change:
        changes["email"] = confirm_email(db, customer, data.email_change)
    for key, value in changes.items():
        setattr(customer, key, value)
    try:
        audit(db, customer.id, "customer_profile_updated", customer.id, fields=list(changes))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This email is already in use.") from None
    db.refresh(customer)
    return customer_payload(customer)
