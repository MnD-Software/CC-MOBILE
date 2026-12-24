from verified_signup import verified_signup
from uuid import uuid4

import pytest
from fakeredis.aioredis import FakeRedis
from fastapi.testclient import TestClient
from redis.exceptions import ConnectionError

from app import middleware
from app.catalogue import catalogue
from app.main import app


LOGIN = "/v1/auth/mobile/login"
REFRESH = "/v1/auth/mobile/refresh"
PASSWORD = "local-test-password"
ORIGIN = {"Origin": "https://example.com"}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(middleware, "time", lambda: 121)
    with TestClient(app) as client:
        monkeypatch.setattr(catalogue, "redis", FakeRedis())
        yield client


def register(client):
    email = f"buyer-{uuid4().hex}@example.com"
    result = verified_signup(client, json={
        "first_name": "Test", "last_name": "Buyer", "email": email, "password": PASSWORD,
    })
    assert result.status_code == 201
    return email, result.json()["refresh_token"]


def login(client, email, password=PASSWORD):
    return client.post(LOGIN, headers=ORIGIN, json={"email": email, "password": password})


def test_failed_login_is_scoped_to_normalized_account_and_window(client, monkeypatch):
    first, token = register(client)
    second, _ = register(client)
    for i in range(5):
        assert login(client, first.upper() if i % 2 else first, "wrong-password").status_code == 401
    blocked = login(client, first)
    assert blocked.status_code == 429
    assert blocked.headers["retry-after"] == "59"
    assert "Retry-After" in blocked.headers["access-control-expose-headers"]
    assert login(client, second).status_code == 200
    assert client.post(REFRESH, json={"refresh_token": token}).status_code == 200
    monkeypatch.setattr(middleware, "time", lambda: 180)
    assert login(client, first).status_code == 200


def test_successes_do_not_spend_failure_budget(client):
    email, _ = register(client)
    for _ in range(6):
        assert login(client, email).status_code == 200


def test_success_clears_earlier_mistakes_in_the_same_minute(client):
    email, _ = register(client)
    for _ in range(2):
        for _ in range(4):
            assert login(client, email, "wrong-password").status_code == 401
        assert login(client, email).status_code == 200


def test_success_keeps_other_password_checks_reserved():
    from fakeredis import FakeRedis as SyncRedis

    cache = SyncRedis()
    for _ in range(5):
        assert cache.eval(middleware._START_LOGIN, 1, "bucket", 5) == 1
    cache.eval(middleware._FINISH_LOGIN, 1, "bucket", "success")
    assert cache.eval(middleware._START_LOGIN, 1, "bucket", 5) == 1
    assert cache.eval(middleware._START_LOGIN, 1, "bucket", 5) == 0
    assert 0 < cache.ttl("bucket") <= 61


def test_background_requests_and_preflights_do_not_exhaust_login(client):
    email, token = register(client)
    for _ in range(21):
        refreshed = client.post(REFRESH, json={"refresh_token": token})
        assert refreshed.status_code == 200
        token = refreshed.json()["refresh_token"]
        response = client.options(LOGIN, headers={**ORIGIN, "Access-Control-Request-Method": "POST"})
        assert response.status_code == 200
    assert login(client, email).status_code == 200


def test_network_flood_limit_is_separate_and_visible_to_web(client):
    email, token = register(client)
    for i in range(120):
        assert login(client, f"unknown-{i}@example.com").status_code == 401
    result = login(client, email)
    assert result.status_code == 429
    assert result.json()["code"] == "LOGIN_NETWORK_BUSY"
    assert result.headers["retry-after"] == "59"
    assert "Retry-After" in result.headers["access-control-expose-headers"]
    assert client.post(REFRESH, json={"refresh_token": token}).status_code == 200


def test_cache_failure_keeps_auth_protected(client, monkeypatch):
    async def unavailable(*args):
        raise ConnectionError()

    monkeypatch.setattr(catalogue.redis, "eval", unavailable)
    assert login(client, "local@example.com").status_code == 503
