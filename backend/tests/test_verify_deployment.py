"""Deployment gates reject stale services without initiating payments."""
from copy import deepcopy

import pytest

import verify_deployment as checker
from app.main import app


@pytest.fixture
def responses(monkeypatch):
    payloads = {
        "/health": {"status": "ok", "service": "cakecity-api", "website_dependency": False, "release": "test"},
        "/openapi.json": deepcopy(app.openapi()),
        "/ready/db": {"status": "ready", "database": "ok"},
        "/v1/catalogue/products?per_page=1": [{"id": 1}],
        "/v1/pages": [{"slug": "privacy-policy"}],
        "/v1/payments/pesapal/config": {"available": True, "provider": "pesapal-api3", "checkout_owner": "app", "environment": "live", "website_dependency": False},
        "/v1/app-checkout/options": {"pickup_enabled": True},
    }
    calls = []

    def read(base, path):
        calls.append(path)
        return deepcopy(payloads[path])

    monkeypatch.setattr(checker, "read_json", read)
    return payloads, calls


def test_current_api_passes_and_only_reads_public_configuration(responses):
    _, calls = responses
    result = checker.verify("http://127.0.0.1:8010/")
    assert result["configuration_blockers"] == []
    assert result["required_routes"] == "present"
    assert "remain unverified" in result["limits"]
    assert len(calls) == 7
    assert not any("/start" in path or "/verify" in path or "/admin" in path for path in calls)


def test_sandbox_preflight_requires_sandbox_payments(responses):
    payloads, _ = responses
    result = checker.verify("https://beta.example.com", "sandbox")
    assert "Pesapal is not configured for the sandbox environment." in result["configuration_blockers"]
    assert "The sandbox-only backend startup guard is not enabled." in result["configuration_blockers"]
    payloads["/v1/payments/pesapal/config"]["environment"] = "sandbox"
    payloads["/health"]["beta_sandbox_only"] = True
    assert checker.verify("https://beta.example.com", "sandbox")["configuration_blockers"] == []


@pytest.mark.parametrize("host", ["cc-mobile-1.onrender.com", "CC-Mobile-1.onrender.com."])
def test_sandbox_preflight_refuses_live_api_before_any_requests(responses, host):
    _, calls = responses
    with pytest.raises(RuntimeError, match="isolated sandbox"):
        checker.verify(f"https://{host}", "sandbox")
    assert calls == []


@pytest.mark.parametrize("route", [
    "/v1/app-orders/{reference}/review/photo",
    "/v1/experience/plans",
    "/v1/experience/orders/{reference}/plan",
    "/v1/experience/orders/{reference}/surprise",
])
def test_beta_detects_missing_celebration_features(responses, route):
    payloads, calls = responses
    del payloads["/openapi.json"]["paths"][route]
    with pytest.raises(RuntimeError, match="missing routes"):
        checker.verify("https://beta.example.com", "sandbox")
    assert calls == ["/health", "/openapi.json"]


@pytest.mark.parametrize("endpoint", ["code", "code-login", "register"])
def test_incomplete_mobile_verification_is_rejected(responses, endpoint):
    payloads, calls = responses
    path = f"/v1/auth/mobile/{endpoint}"
    del payloads["/openapi.json"]["paths"][path]
    with pytest.raises(RuntimeError, match=f"POST {path}"):
        checker.verify("https://api.example.com")
    assert calls == ["/health", "/openapi.json"]


def test_old_club_only_deployment_is_rejected(responses):
    payloads, _ = responses
    del payloads["/openapi.json"]["paths"]["/v1/app-checkout/quote"]["post"]
    with pytest.raises(RuntimeError, match="POST /v1/app-checkout/quote"):
        checker.verify("https://api.example.com")


@pytest.mark.parametrize("schema, field", [
    ("RegisterRequest", "code"), ("Selection", "design_spec"), ("Design", "spec"), ("Design", "numbers")
])
def test_incompatible_request_schema_is_rejected(responses, schema, field):
    payloads, _ = responses
    del payloads["/openapi.json"]["components"]["schemas"][schema]["properties"][field]
    with pytest.raises(RuntimeError, match=f"missing request fields: {schema}.{field}"):
        checker.verify("https://api.example.com")


@pytest.mark.parametrize("required", [["email", "password"], ["phone", "code"]])
def test_registration_contract_is_current(responses, required):
    payloads, _ = responses
    payloads["/openapi.json"]["components"]["schemas"]["RegisterRequest"]["required"] = required
    with pytest.raises(RuntimeError, match="Registration must require a phone"):
        checker.verify("https://api.example.com")


def test_checkout_that_collects_nothing_is_reported_although_it_is_available(responses):
    payloads, _ = responses
    payloads["/v1/payments/pesapal/config"]["test_checkout"] = True
    result = checker.verify("https://api.example.com")
    assert result["checkout_configured"] is True
    assert result["configuration_blockers"] == ["Test checkout is on: orders are accepted without collecting payment."]


def test_http_200_with_unready_database_is_rejected(responses):
    payloads, _ = responses
    payloads["/ready/db"] = {"status": "starting", "database": "unavailable"}
    with pytest.raises(RuntimeError, match="database is not ready"):
        checker.verify("https://api.example.com")


def test_incomplete_business_configuration_is_reported(responses):
    payloads, _ = responses
    payloads["/v1/catalogue/products?per_page=1"] = []
    payloads["/v1/pages"] = []
    payloads["/v1/payments/pesapal/config"].update(available=False, environment="sandbox")
    payloads["/v1/app-checkout/options"] = {"distance_delivery": {"enabled": True, "maps_ready": False}}
    result = checker.verify("https://api.example.com")
    assert len(result["configuration_blockers"]) == 6
    assert result["checkout_configured"] is False


def test_strict_cli_fails_for_incomplete_configuration(responses, monkeypatch, capsys):
    payloads, _ = responses
    payloads["/v1/pages"] = []
    monkeypatch.setattr("sys.argv", ["verify_deployment.py", "https://api.example.com", "--require-checkout"])
    with pytest.raises(SystemExit, match="Checkout configuration checks failed"):
        checker.main()
    assert "privacy policy is not published" in capsys.readouterr().out


@pytest.mark.parametrize("base", ["http://remote.example.com", "https://user:password@example.com", "https://example.com?secret=value"])
def test_unsafe_origins_are_rejected_before_any_requests(base, responses):
    _, calls = responses
    with pytest.raises(RuntimeError, match="HTTPS backend URL"):
        checker.verify(base)
    assert calls == []


def test_rider_release_rejects_preview_even_with_pickup(responses, monkeypatch, capsys):
    payloads, _ = responses
    options = payloads["/v1/app-checkout/options"]
    options.update(delivery_zones=[{"id": "hosted-preview"}], distance_delivery={"preview": True, "maps_ready": True})
    assert checker.verify("https://api.example.com")["configuration_blockers"] == []
    monkeypatch.setattr("sys.argv", ["verify_deployment.py", "https://api.example.com", "--require-delivery"])
    with pytest.raises(SystemExit, match="Checkout configuration checks failed"):
        checker.main()
    assert "Rider delivery needs" in capsys.readouterr().out


@pytest.mark.parametrize("options", [
    {"delivery_zones": [{"id": "westlands"}]},
    {"distance_delivery": {"enabled": True, "maps_ready": True, "origin": {"latitude": -1, "longitude": 36}, "radius_km": 20}},
])
def test_rider_release_accepts_configured_delivery(responses, options):
    payloads, _ = responses
    payloads["/v1/app-checkout/options"] = options
    result = checker.verify("https://api.example.com", require_delivery=True)
    assert result["delivery_configured"] is True
    assert result["configuration_blockers"] == []
