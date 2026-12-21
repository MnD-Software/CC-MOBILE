"""Single-use codes for customer registration and optional passwordless login."""
import hmac
import re
import secrets
import smtplib
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
from typing import Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, EmailStr, Field, TypeAdapter, ValidationError
from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError

from .config import get_settings
from .models import CustomerCode
from .password_recovery import deliver_email


class RequestCode(BaseModel):
    destination: str = Field(min_length=1, max_length=320)
    purpose: Literal["register", "login"]


class CodeLogin(BaseModel):
    email: EmailStr
    code: str = Field(pattern=r"^[0-9]{6}$")


def destination(value):
    value = value.strip()
    if re.fullmatch(r"(?:\+?254|0)[17][0-9]{8}", re.sub(r"[\s()-]", "", value)):
        # A profile contact is not a verified, unique sign-in identity.
        raise HTTPException(422, "SMS codes are not available yet. Use your email address.")
    try:
        return str(TypeAdapter(EmailStr).validate_python(value)).lower()
    except ValidationError:
        raise HTTPException(422, "Enter a valid email address.") from None


def keyed(value):
    return hmac.digest(get_settings().jwt_secret.encode(), value.encode(), "sha256").hex()


def subject_for(purpose, email):
    return keyed(f"customer-code:{purpose}:{email}")


def digest_for(subject, code, customer):
    binding = f"{customer.id}:{customer.password_hash}" if customer else "registration"
    return keyed(f"verify:{subject}:{binding}:{code}")


def issue_code(db, purpose, email, customer):
    settings = get_settings()
    if not settings.password_recovery_enabled:
        raise HTTPException(503, "Email codes are temporarily unavailable. Please try again later.")
    now = datetime.now(UTC)
    subject = subject_for(purpose, email)
    code = f"{secrets.randbelow(1_000_000):06d}"
    digest = digest_for(subject, code, customer)
    db.execute(delete(CustomerCode).where(CustomerCode.expires_at <= now))
    # Retain the cooldown even after success. Concurrent requests must not
    # overwrite a code that has just been sent.
    db.execute(delete(CustomerCode).where(CustomerCode.subject == subject,
                                           CustomerCode.sent_at <= now - timedelta(minutes=1)))
    db.add(CustomerCode(subject=subject, digest=digest, sent_at=now,
                        expires_at=now + timedelta(minutes=10), attempts=0))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(429, "Wait a minute before requesting a new code.", headers={"Retry-After": "60"}) from None
    return code, digest


def send_code(email, purpose, code, digest):
    from .db import SessionLocal
    settings = get_settings()
    action = "create your Cake City account" if purpose == "register" else "sign in to Cake City"
    message = EmailMessage()
    message["From"] = f"{settings.smtp_sender_name} <{settings.smtp_sender_email}>"
    message["To"] = email
    message["Subject"] = "Your Cake City verification code"
    message.set_content(f"Use {code} to {action}. It expires in 10 minutes.\n\n"
                        "Never share this code. If you didn't request it, ignore this email.")
    try:
        deliver_email(message)
    except (OSError, smtplib.SMTPException, ValueError, httpx.HTTPError):
        with SessionLocal() as db:
            db.execute(delete(CustomerCode).where(CustomerCode.digest == digest))
            db.commit()
        return False
    return True


def consume_code(db, purpose, email, code, customer=None):
    subject = subject_for(purpose, email)
    # Reserve an attempt atomically on SQLite and PostgreSQL. A successful
    # claim is committed together with the new account or refresh token.
    digest = db.scalar(update(CustomerCode).where(
        CustomerCode.subject == subject, CustomerCode.attempts < 5,
        CustomerCode.expires_at > datetime.now(UTC),
    ).values(attempts=CustomerCode.attempts + 1).returning(CustomerCode.digest))
    if (not digest or not hmac.compare_digest(digest, digest_for(subject, code, customer))
            or (purpose == "login" and (not customer or customer.role != "customer"))):
        db.commit()
        raise HTTPException(400, "That code is incorrect or expired. Check your email or request a new code.")
    db.execute(update(CustomerCode).where(CustomerCode.subject == subject).values(attempts=5, digest=""))
