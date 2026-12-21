from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import access_codes
from app.db import SessionLocal
from app.main import app
from app.models import Customer, CustomerCode
from verified_signup import request_email, verified_signup

REGISTER = "/v1/auth/mobile/register"
LOGIN = "/v1/auth/mobile/code-login"
SEND = "/v1/auth/mobile/code"


@pytest.fixture
def buyer():
    with TestClient(app) as client:
        yield client, {"email": f"{uuid4().hex}@example.com", "password": "local-test-password",
                       "first_name": "Cake", "last_name": "Customer", "phone": "0712345678"}


def test_direct_signup_requires_phone_and_does_not_send_a_code(buyer, monkeypatch):
    c, data = buyer
    monkeypatch.setattr(access_codes, "deliver_email", lambda _: pytest.fail("Unrequested email"))
    without_phone = {k: v for k, v in data.items() if k != "phone"}
    assert c.post(REGISTER, json=without_phone).status_code == 422
    for invalid in ("", "0700", "07123456789", "invalid"):
        assert c.post(REGISTER, json={**data, "phone": invalid}).status_code == 422
    created = c.post(REGISTER, json={**data, "role": "admin"})
    assert created.status_code == 201
    assert created.json()["customer"]["role"] == "customer"
    assert created.json()["customer"]["phone"] == data["phone"]
    assert created.json()["access_token"]
    assert c.post(REGISTER, json=data).status_code == 409
    login = c.post("/v1/auth/mobile/login", json={"email": data["email"], "password": data["password"]})
    assert login.status_code == 200
    assert login.json()["customer"]["id"] == created.json()["customer"]["id"]


@pytest.mark.parametrize("raw, expected", [
    ("+1 (202) 555-0142", "+12025550142"), ("0044 7700 900123", "+447700900123"),
    ("+91 98765 43210", "+919876543210"), ("0712 345 678", "0712345678"),
])
def test_international_phone_consistent_through_checkout(buyer, raw, expected):
    from app.app_commerce import Billing
    from app.routes_addresses import AddressInput

    client, data = buyer
    created = client.post(REGISTER, json={**data, "phone": raw})
    assert created.status_code == 201
    assert created.json()["customer"]["phone"] == expected
    assert Billing(first_name="A", last_name="B", email=data["email"], phone=raw).phone == expected
    assert AddressInput(label="Home", recipient_name="Buyer", phone=raw, line1="Park Road",
                        area="Westlands", city="Nairobi").phone == expected


def test_legacy_signup_and_login_codes_remain_separate_and_single_use(buyer):
    c, data = buyer
    email = data["email"]
    code = request_email(c, email.upper())
    assert c.post(REGISTER, json={**data, "email": "other@example.com", "code": code}).status_code == 400
    assert c.post(LOGIN, json={"email": email, "code": code}).status_code == 400
    with SessionLocal() as db:
        assert not db.scalar(select(Customer).where(Customer.email == email))
    created = c.post(REGISTER, json={**data, "code": code})
    assert created.status_code == 201
    login = {"email": email, "code": request_email(c, email, "login")}
    result = c.post(LOGIN, json=login)
    assert result.json()["customer"] == created.json()["customer"]
    assert c.post(LOGIN, json=login).status_code == 400


def test_challenges_limit_attempts_resends_and_expiry(buyer, monkeypatch):
    c, data = buyer
    email = data["email"]
    code = request_email(c, email)
    monkeypatch.setattr(access_codes.get_settings(), "password_recovery_enabled", True)
    assert c.post(SEND, json={"destination": email, "purpose": "register"}).status_code == 429
    wrong = "000001" if code != "000001" else "000002"
    for _ in range(5):
        assert c.post(REGISTER, json={**data, "code": wrong}).status_code == 400
    assert c.post(REGISTER, json={**data, "code": code}).status_code == 400
    with SessionLocal() as db:
        row = db.get(CustomerCode, access_codes.subject_for("register", email))
        assert row.attempts == 5
        row.attempts = 0
        row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
        db.commit()
    assert c.post(REGISTER, json={**data, "code": code}).status_code == 400


def test_staff_and_unknown_accounts_do_not_receive_login_codes(buyer):
    c, data = buyer
    assert request_email(c, f"{uuid4().hex}@example.com", "login") is None
    account = verified_signup(c, data).json()["customer"]
    with SessionLocal() as db:
        db.get(Customer, account["id"]).role = "admin"
        db.commit()
    assert request_email(c, account["email"], "login") is None


def test_delivery_failure_invalidates_code_and_sms_stays_off(buyer, monkeypatch):
    c, data = buyer
    monkeypatch.setattr(access_codes.get_settings(), "password_recovery_enabled", True)
    def unavailable(_):
        raise OSError("offline")
    monkeypatch.setattr(access_codes, "deliver_email", unavailable)
    assert c.post(SEND, json={"destination": "+254 712 345 678", "purpose": "login"}).status_code == 422
    assert c.post(SEND, json={"destination": data["email"], "purpose": "register"}).status_code == 503
    with SessionLocal() as db:
        assert not db.get(CustomerCode, access_codes.subject_for("register", data["email"]))
