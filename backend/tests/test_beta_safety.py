import json

import pytest

from app.config import Settings, validate_production_settings


def settings(**overrides):
    return Settings(_env_file=None, **{
        "environment": "development", "beta_sandbox_only": True,
        "pesapal_environment": "sandbox", **overrides,
    })


def test_beta_accepts_sandbox_only():
    validate_production_settings(settings())
    validate_production_settings(settings(pesapal_accounts_json=json.dumps({
        "beta": {"environment": "sandbox"},
    })))


@pytest.mark.parametrize("overrides", [
    {"pesapal_environment": "live"},
    {"hosted_test_checkout_enabled": True},
    {"odoo_enabled": True},
    {"odoo_loyalty_authority": True},
    {"sales_ingest_secret": "test-isolation-violation"},
    {"pesapal_accounts_json": '{"other":{"environment":"live"}}'},
    {"pesapal_accounts_json": "[]"},
    {"pesapal_accounts_json": "{}"},
    {"pesapal_accounts_json": "invalid"},
])
def test_beta_refuses_live_payments_and_business_integrations(overrides):
    with pytest.raises(RuntimeError, match="BETA_SANDBOX_ONLY"):
        validate_production_settings(settings(**overrides))
