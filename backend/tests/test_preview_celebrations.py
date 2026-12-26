from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import preview_celebrations as preview
from app.db import Base, get_db
from app.main import app as production
from app.models import Celebration
from app.routes_club import member


@pytest.fixture()
def review():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    api = FastAPI()
    api.include_router(preview.router)
    actor = SimpleNamespace(id="one", role="customer")
    with Session(engine) as db:
        api.dependency_overrides[get_db] = lambda: db
        api.dependency_overrides[member] = lambda: actor
        with TestClient(api) as client:
            yield client, db, actor
    engine.dispose()


def test_analysis_is_local_and_scoped(review):
    client, _, actor = review
    assert not any(getattr(r, "path", "").startswith("/v1/preview/") for r in production.routes)
    assert client.get("/v1/preview/insights").status_code == 403
    assert client.get("/v1/preview/delivery-estimate?metres=5500").json()["amount_minor"] == 26500
    assert client.get("/v1/preview/delivery-estimate?metres=-50").status_code == 422
    actor.role = "admin"
    assert client.get("/v1/preview/insights").json()["collected"] == 0
    assert client.get("/v1/preview/club").status_code == 200
    assert client.post("/v1/preview/club/birthday").status_code == 403
    actor.role = "rider"
    assert client.get("/v1/preview/club").status_code == 403


def test_preview_gift_is_private_idempotent_and_single_use(review):
    from uuid import uuid4
    from app.checkout_coupons import available, AvailableCoupons
    from app.models import Customer
    client, db, actor = review
    for name in ("one", "two"):
        db.add(Customer(id=name, email=f"{name}@example.com", first_name=name,
                        last_name="Test", role="customer", password_hash="unused"))
    db.commit()
    url = "/v1/preview/gift-cards"
    data = {"request_id": str(uuid4()), "kes": 500, "message": "Happy birthday!",
            "email": None, "gift_style": "violet-silver-heart"}
    assert url not in production.openapi()["paths"]
    assert client.get(url).json()["preview"]
    assert client.post(url, json={**data, "email": "absent@example.com"}).status_code == 422
    assert client.post(url, json={**data, "kes": 0}).status_code == 422
    gift = client.post(url, json=data).json()
    assert gift["gift_style"] == data["gift_style"]
    assert gift["self"] and gift["payment_url"] is None and gift["state"] == "completed"
    assert client.post(url, json=data).json() == gift
    assert client.post(url, json={**data, "kes": 1000}).status_code == 409
    assert len(client.get(url).json()["purchases"]) == 1

    def wallet(subtotal):
        result = available(AvailableCoupons(subtotal_minor=subtotal), actor, db)
        return [c for c in result["coupons"] if c["code"].startswith("gift-test-")]

    card, = wallet(50000)
    assert card["gift_style"] == data["gift_style"]
    assert card["description"] == data["message"] and card["eligible"]
    assert not wallet(49999)[0]["eligible"]
    coupon = db.get(preview.AppCoupon, card["code"])
    assert coupon.usage_limit == 1
    coupon.uses = 1
    db.commit()
    assert not wallet(50000)
    assert client.post(url, json=data).json() == gift
    assert not wallet(50000)
    other = client.post(url, json={**data, "request_id": str(uuid4()), "email":"two@example.com", "gift_style": "ocean-silver-star"})
    assert not other.json()["self"] and not wallet(50000)
    actor.id = "two"
    assert wallet(50000)[0]["gift_style"] == "ocean-silver-star"
    assert len(wallet(50000)) == 1 and not client.get(url).json()["purchases"]
    actor.role = "rider"
    assert client.post(url, json=data).status_code == 403


def test_price_index_and_member_feature(review, monkeypatch):
    client, _, actor = review
    sample = dict(id=7, name="Coffee", slug="coffee", is_in_stock=True, is_purchasable=True,
                  images=[dict(src="/v1/app-media/coffee")],
                  prices=dict(currency_code="KES", currency_minor_unit=2, price="260000"))
    monkeypatch.setattr(preview, "products", lambda db, params: (
        [sample, dict(sample, id=8, is_in_stock=False), dict(sample, id=9, is_purchasable=False)], 1))
    assert client.get("/v1/preview/size-prices").json() == {"7": 2600}
    assert client.put("/v1/preview/first-look/7").status_code == 403
    actor.role = "admin"
    assert client.put("/v1/preview/first-look/8").status_code == 422
    assert client.put("/v1/preview/first-look/7").status_code == 200
    actor.role = "customer"
    assert [p["id"] for p in client.get("/v1/preview/club").json()["early"]] == [7]


def test_votes_are_private_idempotent_and_expire(review, monkeypatch):
    client, db, actor = review
    rows = [dict(id=i, name="Coffee <cake>", images=[dict(src="/v1/app-media/abc")],
                 is_in_stock=True, is_purchasable=True) for i in (1, 2)]
    monkeypatch.setattr(preview, "products", lambda db, params: (rows, 1))
    assert client.post("/v1/preview/polls", json={"ids": [1, 1]}).status_code == 422
    url = client.post("/v1/preview/polls", json={"ids": [1, 2]}).json()["path"]
    actor.id = "another"
    doc = client.get(url)
    assert "Coffee &lt;cake&gt;" in doc.text and "<cake>" not in doc.text
    assert "no-store" in doc.headers["cache-control"]
    assert "1 votes" in client.post(url+"?choice=0").text
    client.post(url+"?choice=1")
    assert len(list(db.scalars(select(preview.Vote)))) == 1
    db.scalar(select(preview.Poll)).expires = datetime.now(UTC) - timedelta(seconds=10)
    db.commit()
    assert client.get(url).status_code == 404


def test_reward_is_scoped_and_repeated_claim_uses_same_coupon(review):
    client, db, actor = review
    now = datetime.now(preview.EAT)
    db.add(Celebration(id="one", customer_id=actor.id, occasion="birthday", month=now.month, day=1, name="Test"))
    db.commit()
    url = "/v1/preview/club/birthday"
    response = client.post(url)
    assert response.status_code == 200
    assert client.post(url).json() == response.json()
    assert client.post("/v1/preview/club/surprise").status_code == 409
    actor.id = "another"
    assert client.post(url).status_code == 409
    row = db.get(preview.AppCoupon, response.json()["code"])
    assert row.customer_id == "one" and row.usage_limit == 1


def test_scheduled_preview_stays_hidden_until_due(review):
    from uuid import uuid4
    from app.checkout_coupons import available, AvailableCoupons
    from app.models import Customer
    client, db, actor = review
    db.add(Customer(id=actor.id, email="one@example.com", first_name="One",
                    last_name="Test", role="customer", password_hash="unused"))
    db.commit()
    url = "/v1/preview/gift-cards"
    data = {"request_id": str(uuid4()), "kes": 500, "email": None,
            "deliver_at": (datetime.now(UTC) + timedelta(days=1)).isoformat()}
    response = client.post(url, json=data).json()
    assert response["state"] == "scheduled"
    assert client.post(url, json=data).json() == response
    assert client.post(url, json={**data, "deliver_at": None}).status_code == 409
    assert not any(c["code"].startswith("gift-") for c in
                   available(AvailableCoupons(subtotal_minor=50000), actor, db)["coupons"])
