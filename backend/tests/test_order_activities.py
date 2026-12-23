import json
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import live_activities as live, delivery_eta
from app.config import get_settings
from app.models import RefreshToken
from app.commerce_models import AppOrder
from app.logistics_models import LogisticsTask, RiderPosition
from app.security import token_hash
from test_order_history_filters import seed
from test_pesapal import system
from test_logistics import delivery, actor
from test_live_tracking import moving, fix

ENDPOINT = "/v1/account/live-activities"
DATA = dict(activity_id="test-1", reference="APP-ACTIVE", push_token="aa"*32, refresh_token="x"*40)


def setup_activity(system, monkeypatch):
    seed(system)
    monkeypatch.setattr(live, "enabled", lambda: True)
    with Session(system["engine"]) as db:
        order = db.scalar(select(AppOrder).where(AppOrder.reference == "APP-ACTIVE"))
        order.paid_at = datetime.now(UTC)
        order.snapshot = {**order.snapshot, "checkout": {"fulfilment": "delivery"}}
        db.add(RefreshToken(token_hash=token_hash(DATA["refresh_token"]), customer_id="buyer",
                            expires_at=datetime.now(UTC)+timedelta(days=1)))
        db.commit()
    return system["client"]


def test_private_registration_rotation_and_revocation(system, monkeypatch):
    client = setup_activity(system, monkeypatch)
    assert client.post(ENDPOINT, json={**DATA, "push_token": "xyz"*20}).status_code == 422
    assert client.post(ENDPOINT, json={**DATA, "reference": "APP-OTHER"}).status_code == 404
    assert client.post(ENDPOINT, json={**DATA, "refresh_token": "y"*40}).status_code == 409
    assert client.post(ENDPOINT, json=DATA).json() == {"enabled": True}
    assert client.post(ENDPOINT, json={**DATA, "push_token": "bb"*32}).status_code == 200
    actor("other", "customer")
    client.delete(ENDPOINT+"/test-1")
    with Session(system["engine"]) as db:
        row = db.get(live.Activity, "test-1")
        assert row.token != "bb"*32 and live.cipher().decrypt(row.token.encode()).decode() == "bb"*32
        db.get(RefreshToken, row.session_hash).revoked = True
        db.commit()
        live.dispatch(db, "test-1", None, datetime.now(UTC))
        assert db.get(live.Activity, "test-1") is None


def test_cancelled_order_ends_without_success_and_apple_errors_do_not_leak_tokens(system, monkeypatch):
    client = setup_activity(system, monkeypatch)
    monkeypatch.setattr(live, "authorization", lambda _: "test")
    assert client.post(ENDPOINT, json=DATA).status_code == 200
    now = datetime.now(UTC)
    with Session(system["engine"]) as db:
        order = db.scalar(select(AppOrder).where(AppOrder.reference == "APP-ACTIVE"))
        order.state = "cancelled"
        db.commit()
        aps = live.payload(order, {}, now)["aps"]
        assert aps["event"] == "end" and aps["dismissal-date"] < aps["timestamp"]
        assert json.loads(aps["content-state"]["props"])["stage"] == "refresh"
        with httpx.MockTransport(lambda _: httpx.Response(503)) as transport:
            live.dispatch(db, "test-1", transport, now)
        assert db.get(live.Activity, "test-1").sent_at is None
        with httpx.MockTransport(lambda _: httpx.Response(410)) as transport:
            live.dispatch(db, "test-1", transport, now + timedelta(minutes=3))
        assert db.get(live.Activity, "test-1") is None


def test_apple_payload_deduplication_and_completion(system, monkeypatch):
    client = setup_activity(system, monkeypatch)
    assert client.post(ENDPOINT, json=DATA).status_code == 200
    received = []
    monkeypatch.setattr(live, "authorization", lambda _: "mock")
    def receive(request):
        assert request.headers["apns-topic"] == "ke.co.cakecity.mobile.push-type.liveactivity"
        assert request.headers["apns-push-type"] == "liveactivity"
        assert "private@example.com" not in request.content.decode()
        assert DATA["push_token"] not in request.content.decode()
        received.append(json.loads(request.content)["aps"])
        return httpx.Response(200)
    now = datetime.now(UTC)
    with Session(system["engine"]) as db, httpx.MockTransport(receive) as transport:
        live.dispatch(db, "test-1", transport, now)
        live.dispatch(db, "test-1", transport, now + timedelta(seconds=20))
        assert len(received) == 1
        state = received[0]["content-state"]
        assert state["name"] == "CakeCityOrder"
        assert json.loads(state["props"])["stage"] == "preparing"
        order = db.scalar(select(AppOrder).where(AppOrder.reference == "APP-ACTIVE"))
        order.state = "completed"
        db.commit()
        live.dispatch(db, "test-1", transport, now + timedelta(seconds=40))
        assert received[1]["event"] == "end"
        assert received[1]["dismissal-date"] == received[1]["timestamp"] + 8
        assert db.get(live.Activity, "test-1") is None


def test_road_estimate_needs_fresh_assigned_fix_and_matching_destination(delivery, monkeypatch):
    task = moving(delivery)
    settings = get_settings()
    monkeypatch.setattr(settings, "live_eta_enabled", True)
    monkeypatch.setattr(settings, "google_maps_api_key", "test-only")
    requests = []
    async def duration(*args, **kwargs):
        requests.append(kwargs["json"])
        return {"routes": [{"duration": "600s"}]}
    monkeypatch.setattr(delivery_eta, "google_request", duration)
    with Session(delivery["engine"]) as db:
        row = db.get(LogisticsTask, task["id"])
        order = db.get(AppOrder, row.order_id)
        order.state = "out_for_delivery"
        order.snapshot = {**order.snapshot, "checkout": {"fulfilment": "delivery"},
                          "route": {"destination_address": row.destination,
                                    "destination": {"latitude": -1.2, "longitude": 36.85}}}
        db.commit()
    for _ in range(2):
        result = delivery["client"].put(f"/v1/rider/tasks/{task['id']}/location", json=fix())
        assert result.status_code == 200, result.text
    assert len(requests) == 1
    actor("buyer", "customer")
    result = delivery["client"].get("/v1/account/home-orders").json()["data"][0]
    assert result["eta_valid_until"] < result["estimated_arrival_at"]
    with Session(delivery["engine"]) as db:
        row = db.get(LogisticsTask, task["id"])
        order = db.get(AppOrder, row.order_id)
        now = datetime.now(UTC)
        body = live.payload(order, delivery_eta.arrival_fields(db, order), now)
        assert "arrivalLabel" in body["aps"]["content-state"]["props"]
        row.destination = "Another stop"
        assert not delivery_eta.arrival_fields(db, order)
        db.rollback()
        db.get(RiderPosition, row.id).recorded_at = now - timedelta(seconds=100)
        db.commit()
        assert not delivery_eta.arrival_fields(db, order)
