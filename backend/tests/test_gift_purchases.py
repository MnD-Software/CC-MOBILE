from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.commerce_models import AppCoupon
from app.config import get_settings
from test_celebration_upgrades import login
from test_pesapal import system, ipn, quote, place

URL = "/v1/account/gift-cards"
DATA = {"email": "other@example.com", "kes": 2500, "request_id": str(uuid4()), "message": "For you", "gift_style": "jade-silver-bloom"}


def test_gift_is_issued_once_only_after_verification(system):
    s = system
    client = s["client"]
    assert client.get(URL).json()["enabled"]
    for values in [{"email": "buyer@example.com"}, {"kes": -1}, {"kes": 0}, {"kes": 1.5}]:
        assert client.post(URL, json={**DATA, **values}).status_code == 422
    assert client.post(URL, json={**DATA, "gift_style": "invalid"}).status_code == 422
    response = client.post(URL, json=DATA)
    assert response.status_code == 200, response.text
    gift = response.json()
    assert gift["gift_style"] == DATA["gift_style"]
    assert client.post(URL, json={**DATA, "gift_style": "berry-gold-star"}).status_code == 409
    assert gift["state"] == "pending" and gift["payment_url"]
    assert client.post(URL, json=DATA).json() == gift
    assert client.post(URL, json={**DATA, "kes": 500}).status_code == 409
    assert sum(url.endswith("SubmitOrderRequest") for _, url, _ in s["calls"]) == 1
    check = URL + "/" + gift["reference"] + "/verify"
    login("other")
    assert client.post(check).status_code == 404
    assert not client.get(URL).json()["purchases"]
    login()
    for key, bad in [("amount", 25), ("currency", "USD"), ("returned_reference", "wrong"), ("tracking", str(uuid4()))]:
        original = s.get(key, s["reference"])
        s[key] = bad
        assert ipn(s).status_code == 409
        s[key] = original
    with Session(s["engine"]) as db:
        assert not db.scalar(select(AppCoupon))
    assert client.post(check).json()["state"] == "completed"
    assert ipn(s).status_code == 200
    with Session(s["engine"]) as db:
        card = db.scalars(select(AppCoupon)).one()
        assert card.customer_id == "other" and card.amount_minor == 250000
        s["payload"]["coupon_code"] = card.code
    assert client.post("/v1/app-checkout/quote", json=s["payload"]).status_code == 409
    login("other")
    wallet = client.post("/v1/account/coupons/available", json={"subtotal_minor": 0}).json()
    received = next(c for c in wallet["coupons"] if c["code"] == card.code)
    assert received["gift_style"] == DATA["gift_style"]
    assert received["gift_message"] == "For you" and received["gift_sender"] == "Test"
    assert "buyer@example.com" not in str(received)
    login()
    other = client.post("/v1/account/coupons/available", json={"subtotal_minor": 0, "saved_codes": [card.code]}).json()
    assert all("gift_sender" not in c and "gift_message" not in c for c in other["coupons"])
    login("other")
    assert place(s, quote(s)).json()["total_minor"] == 0
    assert client.post("/v1/app-checkout/quote", json=s["payload"]).status_code == 409
    s["state"] = 3
    assert ipn(s).status_code == 200
    with Session(s["engine"]) as db:
        assert not db.get(AppCoupon, s["payload"]["coupon_code"]).enabled


def test_test_checkout_never_purchases_gifts(system, monkeypatch):
    client = system["client"]
    for key, value in [("hosted_test_checkout_enabled", True), ("beta_sandbox_only", True),
                       ("pesapal_environment", "sandbox")]:
        with monkeypatch.context() as patch:
            patch.setattr(get_settings(), key, value)
            assert not client.get(URL).json()["enabled"]
            assert client.post(URL, json=DATA).status_code == 409
    assert not system["calls"]


def test_gift_uncertain_never_resubmits(system):
    system["timeout"] = True
    client = system["client"]
    for _ in range(2):
        assert client.post(URL, json=DATA).json()["state"] == "uncertain"
    assert sum(url.endswith("SubmitOrderRequest") for _, url, _ in system["calls"]) == 1
    assert ipn(system).status_code == 200
    assert client.get(URL).json()["purchases"][0]["state"] == "completed"

def test_untrusted_payment_link_and_duplicate_reversal(system):
    system["redirect"] = "https://example.com/pay"
    client = system["client"]
    result = client.post(URL, json=DATA).json()
    assert result["state"] == "uncertain" and not result["payment_url"]
    system["state"] = 3
    assert ipn(system).status_code == 200
    system["state"] = 1
    assert ipn(system).status_code == 200
    with Session(system["engine"]) as db:
        assert not db.scalar(select(AppCoupon))


def test_non_customer_cannot_issue_a_paid_gift(system):
    login("buyer", "rider")
    assert system["client"].post(URL, json=DATA).status_code == 409
    assert not system["calls"]


def test_scheduled_gift_release_and_replay(system):
    from datetime import UTC, datetime, timedelta
    from app.gift_purchases import GiftSchedule
    from app.promotions import PromotionRule, eligibility
    client = system["client"]
    now = datetime.now(UTC)
    for bad in [now.isoformat(), "2031-02-02T00:00:00", (now + timedelta(days=367)).isoformat()]:
        assert client.post(URL, json={**DATA, "deliver_at": bad}).status_code == 422
    when = (now + timedelta(days=1)).isoformat()
    data = {**DATA, "deliver_at": when}
    gift = client.post(URL, json=data).json()
    assert gift["state"] == "pending"
    assert client.post(URL, json=DATA).status_code == 409
    assert ipn(system).status_code == 200
    assert client.post(URL, json=data).json()["state"] == "scheduled"
    assert client.get(URL).json()["purchases"][0]["deliver_at"] == when
    login("other")
    url = "/v1/account/coupons/available"
    def cards():
        rows = client.post(url, json={"subtotal_minor": 0}).json()["coupons"]
        return [row for row in rows if row["code"].startswith("gift-")]
    assert not cards()
    with Session(system["engine"]) as db:
        card = db.scalar(select(AppCoupon).where(AppCoupon.code.startswith("gift-paid-")))
        assert not eligibility(db, card, "other")
        past = (now - timedelta(minutes=1)).isoformat()
        rule = db.get(PromotionRule, card.code)
        rule.payload = {**rule.payload, "starts_at": past}
        db.get(GiftSchedule, gift["reference"]).deliver_at = past
        db.commit()
    assert len(cards()) == 1
    login()
    assert client.get(URL).json()["purchases"][0]["state"] == "completed"
