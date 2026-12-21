from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.commerce_models import AppDeliveryZone, AppPolicy, AppProduct
from app.config import get_settings
from app.preparation import check_time
from test_pesapal import system, quote, place  # noqa: F401


def test_hosted_no_charge_delivery_does_not_leak_into_paid_checkout(system, monkeypatch):
    client = system["client"]
    monkeypatch.setattr(get_settings(), "hosted_test_checkout_enabled", True)
    path = "/v1/app-checkout/options"
    assert client.get(path).json()["delivery_zones"][0]["fee_minor"] == 30000
    with Session(system["engine"]) as db:
        db.delete(db.get(AppDeliveryZone, "zone"))
        db.commit()
    zone, = client.get(path).json()["delivery_zones"]
    system["payload"].update(fulfilment="delivery", delivery_zone_id=zone["id"])
    q = quote(system)
    order = place(system, q).json()
    assert order["review_checkout"] and order["due_now_minor"] == 0
    assert q["checkout"]["billing"]["address"] == "Test street"
    assert not system["calls"]
    monkeypatch.setattr(get_settings(), "hosted_test_checkout_enabled", False)
    assert client.get(path).json()["delivery_zones"] == []
    assert client.post("/v1/app-checkout/quote", json=system["payload"]).status_code == 409
    with Session(system["engine"]) as db:
        assert not db.scalar(select(AppDeliveryZone.id))


@pytest.mark.parametrize("method", ["pickup", "delivery"])
def test_standard_order_requires_destination_and_future_time(system, method):
    payload = system["payload"]
    payload.update(fulfilment=method, delivery_zone_id="zone" if method == "delivery" else None)
    post = system["client"].post
    path = "/v1/app-checkout/quote"
    future = payload.pop("requested_at")
    assert post(path, json=payload).status_code == 422
    payload["requested_at"] = (datetime.now(UTC) - timedelta(minutes=1)).isoformat()
    assert post(path, json=payload).status_code == 422
    payload["requested_at"] = future
    if method == "pickup":
        payload.pop("pickup_location_id")
    else:
        payload["billing"]["address"] = "   "
    assert post(path, json=payload).status_code == 422
    assert not system["calls"]


def test_exact_elapsed_day():
    now = datetime(2026, 12, 31, 21, 5, tzinfo=UTC)
    check_time(now + timedelta(hours=24), custom=True, now=now)
    with pytest.raises(HTTPException):
        check_time(now + timedelta(hours=24, seconds=-1), custom=True, now=now)


@pytest.mark.parametrize("method", ["pickup", "delivery"])
def test_mixed_basket_requires_full_day_for_custom_department(system, method):
    client = system["client"]
    with Session(system["engine"]) as db:
        cake = db.get(AppProduct, 12)
        db.add(AppProduct(id=99, slug="theme", payload={**cake.payload, "categories":[{"id":123}]},
                          price_minor=740000, allocation=5, enabled=True))
        db.commit()
    assert not client.get("/v1/app-checkout/options?product_ids=12").json()["custom_preparation"]
    assert client.get("/v1/app-checkout/options?product_ids=12,99").json()["custom_preparation"]
    payload = system["payload"]
    payload.update(fulfilment=method, delivery_zone_id="zone" if method=="delivery" else None)
    payload["items"].append({"product_id":99, "quantity":1})
    for invalid in [None, "2030-01-01T09:00", (datetime.now(UTC)+timedelta(hours=23)).isoformat()]:
        payload["requested_at"] = invalid
        assert client.post("/v1/app-checkout/quote", json=payload).status_code == 422
    payload["requested_at"] = (datetime.now(UTC)+timedelta(hours=25)).isoformat()
    q = quote(system)
    assert q["checkout"]["requested_at"]
    assert place(system,q).status_code == 200


def test_published_windows_enforce_capacity_and_custom_lead_time(system):
    from app.experience import FulfilmentSlot
    now = datetime.now(UTC)
    with Session(system["engine"]) as db:
        cake = db.get(AppProduct, 12)
        cake.payload = {**cake.payload, "categories": [{"id": 123, "name": "Custom Cakes"}]}
        db.add(AppPolicy(id="category:123", payload={"enabled": True}))
        for hours in (23, 26):
            start = now + timedelta(hours=hours)
            db.add(FulfilmentSlot(id=str(hours), label="Morning", fulfilment="pickup",
                                   starts_at=start, ends_at=start + timedelta(hours=1),
                                   capacity=1, cutoff_at=now + timedelta(hours=2)))
        db.commit()
    payload = system["payload"]
    payload["requested_at"] = (now + timedelta(days=2)).isoformat()
    post = system["client"].post
    assert post("/v1/app-checkout/quote", json=payload).status_code == 409
    payload["delivery_slot_id"] = "23"
    assert post("/v1/app-checkout/quote", json=payload).status_code == 422
    del payload["requested_at"]
    early = post("/v1/app-checkout/quote", json=payload)
    assert early.status_code == 422 and "24 hours" in early.text, early.text
    payload["delivery_slot_id"] = "26"
    assert place(system).status_code == 200
    assert post("/v1/app-checkout/quote", json=payload).status_code == 409
