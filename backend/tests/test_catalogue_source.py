"""Exercise admin switching against an isolated catalogue and mocked transport."""
from types import SimpleNamespace

import pytest
from sqlalchemy.orm import Session

from app import catalogue_source as source
from app.app_catalogue import products
from app.config import get_settings
from app.main import app
from app.routes_club import member
from test_pesapal import system, quote, place, start

PATH = "/v1/admin/catalogue-source"
PHOTO = "https://cakecity.co.ke/wp-content/uploads/2026/lotus.jpg"


def product(identity):
    return {"id": identity, "name": "Lotus cake", "type": "simple",
            "is_in_stock": True, "is_purchasable": True,
            "prices": {"price": "410000", "currency_minor_unit": 2, "currency_code": "KES"},
            "images": [{"id": 22, "src": PHOTO}]}


def actor(role):
    app.dependency_overrides[member] = lambda: SimpleNamespace(id="buyer", role=role)


def update(s, enabled, revision):
    return s["client"].put(PATH, json={"woocommerce": enabled, "revision": revision})


def ids(s):
    with Session(s["engine"]) as db:
        return [p["id"] for p in products(db, {})[0]]


@pytest.fixture
def preview(system, monkeypatch):
    async def fetch():
        return [product(12)], {}
    monkeypatch.setattr(source, "download", fetch)
    monkeypatch.setattr(get_settings(), "hosted_test_checkout_enabled", True)
    actor("admin")
    return system


def test_admin_only_and_disabled_outside_test_checkout(system):
    for role in ("customer", "staff", "ecommerce_manager"):
        actor(role)
        assert system["client"].get(PATH).status_code == 403
        assert update(system, True, 0).status_code == 403
    actor("admin")
    assert not system["client"].get(PATH).json()["available"]
    assert update(system, True, 0).status_code == 403
    assert ids(system) == [12]


def test_preview_shows_full_prices_but_collects_zero_including_delivery(preview, monkeypatch):
    s = preview
    assert ids(s) == [12]
    assert not s["client"].get(PATH).json()["woocommerce"]
    result = update(s, True, 0)
    assert result.status_code == 200, result.text
    assert result.json()["count"] == 1
    assert ids(s) == [source.OFFSET + 12]
    assert update(s, False, 0).status_code == 409
    assert s["client"].post("/v1/app-checkout/quote", json=s["payload"]).status_code == 409
    actor("customer")
    s["payload"]["items"][0]["product_id"] += source.OFFSET
    s["payload"].update(fulfilment="delivery", delivery_zone_id="zone", pickup_location_id=None)
    order = place(s)
    assert order.status_code == 200, order.text
    data = order.json()
    assert data["total_minor"] == 440000 and data["due_now_minor"] == 0
    assert data["review_checkout"] and start(s, data["reference"]).status_code == 409
    assert s["calls"] == []
    home = s["client"].get("/v1/experience/home").json()
    assert "lotus.jpg" in home["usual"][0]["image"]
    assert home["products"][0]["images"][0]["src"] == PHOTO
    photo = s["client"].get("/v1/app-media/source", params={"url": PHOTO}, follow_redirects=False)
    assert photo.status_code == 307 and photo.headers["location"] == PHOTO
    monkeypatch.setattr(get_settings(), "hosted_test_checkout_enabled", False)
    assert ids(s) == [12]
    assert s["client"].post("/v1/app-checkout/quote", json=s["payload"]).status_code == 409
    assert start(s, data["reference"]).status_code == 409
    assert not s["calls"]


def test_refresh_is_atomic_and_switching_back_preserves_app_products(preview, monkeypatch):
    s = preview
    assert update(s, True, 0).status_code == 200
    old = source.download
    async def broken():
        return [], {}
    monkeypatch.setattr(source, "download", broken)
    assert update(s, True, 1).status_code == 502
    assert ids(s) == [source.OFFSET + 12]
    monkeypatch.setattr(source, "download", old)
    assert update(s, True, 1).json()["revision"] == 2
    s["payload"]["items"][0]["product_id"] += source.OFFSET
    q = quote(s)
    assert update(s, False, 2).json()["woocommerce"] is False
    assert place(s, q).status_code == 409
    assert ids(s) == [12]
    assert not s["calls"]


def test_variations_use_separate_ids_and_untrusted_images_are_rejected():
    parent = dict(product(7), type="variable", variations=[
        {"id": 9, "attributes": [{"name": "Cake Size", "value": "1kg"}]}])
    child = dict(product(9), parent=7, type="variation")
    snapshot = source.prepare([parent], {9: child})
    assert snapshot[source.OFFSET+7]["variations"][0]["id"] == source.OFFSET+9
    assert snapshot[source.OFFSET+9]["parent"] == source.OFFSET+7
    for url in ("http://cakecity.co.ke/lotus.jpg", "https://cakecity.co.ke.evil.test/lotus.jpg",
                "https://cakecity.co.ke/redirect", "https://i0.wp.com/elsewhere.test/photo.png"):
        assert not source.safe_image(url)
