from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from email_validator import EmailNotValidError, validate_email
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./cakecity-dev.db"
    jwt_secret: str = "development-only-change-me"
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    live_activities_enabled: bool = False
    live_eta_enabled: bool = False
    apns_team_id: str = ""
    apns_key_id: str = ""
    apns_private_key: str = ""
    cors_origins: str = "*"
    woocommerce_store_url: str = "https://cakecity.co.ke/wp-json/wc/store/v1"
    environment: str = "development"
    beta_sandbox_only: bool = False
    # Explicit deployment switch; never controlled by the mobile client.
    hosted_test_checkout_enabled: bool = False
    club_minimum_redemption: int = Field(default=1, ge=1, le=500)
    club_event_secret: str = ""
    woocommerce_webhook_secret: str = ""
    woocommerce_api_url: str = "https://cakecity.co.ke/wp-json/wc/v3"
    woocommerce_consumer_key: str = ""
    woocommerce_consumer_secret: str = ""
    pesapal_consumer_key: str = ""
    pesapal_consumer_secret: str = ""
    pesapal_environment: Literal["live", "sandbox"] = "live"
    pesapal_account_id: str = "primary"
    pesapal_accounts_json: str = ""
    app_public_url: str = ""
    sales_ingest_secret: str = ""
    pesapal_public_url: str = ""
    render_external_url: str = ""
    redis_url: str = ""
    password_recovery_enabled: bool = False
    resend_api_key: str = ""
    smtp_host: str = ""
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_sender_email: str = ""
    smtp_sender_name: str = "Cake City"
    smtp_timeout_seconds: int = Field(default=10, ge=1, le=30)
    google_maps_api_key: str = ""
    google_maps_browser_key: str = ""
    odoo_enabled: bool = False
    push_enabled: bool = False
    concierge_enabled: bool = False
    openai_api_key: str = ""
    concierge_model: str = "gpt-6.1-sol"
    concierge_daily_limit: int = Field(default=20, ge=1, le=100)
    expo_push_access_token: str = ""
    odoo_url: str = ""
    odoo_database: str = ""
    odoo_api_key: str = ""
    odoo_source_id: str = "cakecity-odoo"
    odoo_company_id: int = Field(default=0, ge=0)
    odoo_webhook_secret: str = ""
    odoo_loyalty_authority: bool = False
    odoo_require_mapped_products: bool = True
    odoo_catalogue_max_age_seconds: int = Field(default=300, ge=30, le=86400)
    database_pool_size: int = Field(default=5, ge=1, le=50)
    database_max_overflow: int = Field(default=5, ge=0, le=50)
    club_earn_minor: int = Field(default=10000, gt=0)
    club_point_value_minor: int = Field(default=100, gt=0)
    club_expiry_days: int = Field(default=365, ge=1, le=3650)
    wallet_public_url: str = ""
    apple_wallet_pass_type: str = ""
    apple_wallet_team_id: str = ""
    apple_wallet_certificate_path: str = ""
    apple_wallet_key_path: str = ""
    apple_wallet_wwdr_path: str = ""
    apple_wallet_icon_path: str = ""
    google_wallet_service_account_path: str = ""
    google_wallet_class_id: str = ""

    model_config = SettingsConfigDict(env_file=(".env", ".env.odoo.local"), case_sensitive=False, extra="ignore")

    @property
    def sqlalchemy_url(self) -> str:
        if self.database_url.startswith("postgres://"):
            return "postgresql+psycopg://" + self.database_url[len("postgres://") :]
        if self.database_url.startswith("postgresql://"):
            return "postgresql+psycopg://" + self.database_url[len("postgresql://") :]
        return self.database_url

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


def validate_production_settings(settings: Settings) -> None:
    """Apply on every launch path; errors name keys, never their values."""
    if settings.beta_sandbox_only:
        import json
        if settings.pesapal_environment != "sandbox" or settings.hosted_test_checkout_enabled:
            raise RuntimeError("BETA_SANDBOX_ONLY requires PESAPAL_ENVIRONMENT=sandbox and HOSTED_TEST_CHECKOUT_ENABLED=false.")
        if settings.odoo_enabled or settings.odoo_loyalty_authority or settings.sales_ingest_secret:
            raise RuntimeError("BETA_SANDBOX_ONLY forbids Odoo integration and SALES_INGEST_SECRET.")
        if settings.pesapal_accounts_json:
            try:
                profiles = json.loads(settings.pesapal_accounts_json)
                if not isinstance(profiles, dict) or not profiles or any(
                    not isinstance(profile, dict) or profile.get("environment") != "sandbox"
                    for profile in profiles.values()
                ):
                    raise ValueError()
            except (ValueError, TypeError):
                raise RuntimeError("BETA_SANDBOX_ONLY requires every PESAPAL_ACCOUNTS_JSON profile to use sandbox.") from None
    if settings.hosted_test_checkout_enabled and (settings.odoo_enabled or settings.odoo_loyalty_authority):
        raise RuntimeError("Disable ODOO_ENABLED and ODOO_LOYALTY_AUTHORITY for hosted test checkout.")
    if settings.environment.casefold() != "production":
        return
    if not settings.sqlalchemy_url.startswith("postgresql"):
        raise RuntimeError("Set a persistent PostgreSQL DATABASE_URL before starting production.")
    secret = settings.jwt_secret.strip()
    if len(secret) < 32 or any(word in secret.casefold() for word in ("change-me", "replace-with", "development-only", "test-secret")):
        raise RuntimeError("Set a unique random JWT_SECRET of at least 32 characters before starting production.")
    for origin in settings.cors_origin_list:
        parsed = urlsplit(origin)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment or "*" in origin:
            raise RuntimeError("CORS_ORIGINS must contain explicit HTTPS origins, or be empty for native-only access.")
    if not settings.redis_url:
        raise RuntimeError("Set REDIS_URL to enable shared production authentication and mutation rate limits.")
    if settings.password_recovery_enabled:
        required = {
            "SMTP_HOST": settings.smtp_host,
            "SMTP_USERNAME": settings.smtp_username,
            "SMTP_PASSWORD": settings.smtp_password,
            "SMTP_SENDER_EMAIL": settings.smtp_sender_email,
        }
        if settings.resend_api_key.strip():
            required = {"SMTP_SENDER_EMAIL": settings.smtp_sender_email}
        missing = [key for key, value in required.items() if not value.strip()]
        if missing:
            raise RuntimeError(
                "Configure SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD and SMTP_SENDER_EMAIL or RESEND_API_KEY and SMTP_SENDER_EMAIL "
                "before enabling PASSWORD_RECOVERY_ENABLED."
            )
        sender = settings.smtp_sender_email.strip()
        if "\r" in sender or "\n" in sender:
            raise RuntimeError("Set a valid SMTP_SENDER_EMAIL before enabling password recovery.")
        try:
            validate_email(sender, check_deliverability=False)
        except EmailNotValidError:
            raise RuntimeError("Set a valid SMTP_SENDER_EMAIL before enabling password recovery.") from None
        if "\r" in settings.smtp_sender_name or "\n" in settings.smtp_sender_name:
            raise RuntimeError("Set an SMTP_SENDER_NAME without line breaks before enabling password recovery.")
