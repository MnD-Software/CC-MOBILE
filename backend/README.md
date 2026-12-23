# Cake City API

Deployable FastAPI service for the Cake City mobile app. It uses Neon PostgreSQL in production and SQLite for local development.

## Local

Use Python 3.12 for the validated dependency set (minimum 3.11). If OneDrive prevents package replacement, create the virtual environment outside the synced directory and install `requirements.txt` there; the older environment does not automatically receive security updates.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:DATABASE_URL = 'sqlite:///./cakecity-dev.db'
$env:JWT_SECRET = 'local-only-secret'
uvicorn app.main:app --reload
```

Health checks:

- `GET /health`
- `GET /ready/db`
- `GET /docs`

## Render

Create a Web Service from the GitHub repository with root directory `backend`:

- Runtime: Python
- Build: `pip install -r requirements.txt`
- Start: `python -m app.start`
- Health check: `/health`

Required environment variables:

- `DATABASE_URL`: Neon pooled connection string
- `JWT_SECRET`: long random secret
- `CORS_ORIGINS`: explicit comma-separated HTTPS origins, or empty for native-only access
- `REDIS_URL`: provisioned shared rate-limit/cache service; required in production
- `ENVIRONMENT=production`

## Scope

Every production launch path, including direct Uvicorn, rejects ephemeral storage, default/short JWT signing secrets, wildcard/non-HTTPS CORS origins and absent shared rate limiting. Provision and verify these settings in staging before deployment. Empty CORS origins allow native clients without enabling browser cross-origin access.

### Sign-in limits

Redis tracks five failed password checks per normalized email in each clock minute. Concurrent checks reserve a slot until verification finishes. Successful checks release their slots. A separate flood limit allows up to 120 password submissions per network address per minute. Session refresh and logout each have their own 180-request allowance. A throttled request returns HTTP 429 with the seconds until the next minute in `Retry-After`.

For local tests, run `python -m pip install -r requirements-test.txt` inside `backend`, then `python -m pytest tests/test_auth_rate_limits.py -q`. These tests use an in-memory Redis emulator with Lua support. The Render build continues to use `requirements.txt`.

The separate [TEST payment service](../docs/PAYMENT_SANDBOX_RUNBOOK.md) is available for isolated backend scenarios. It is never mounted on this commerce application and cannot create live orders or collect funds.

The backend now includes Club membership and ledger APIs, verified WooCommerce order linking and webhook reconciliation, reward coupon issuing, birthday/referral benefits, cloud saved codes, celebration dates, and staff-managed support/custom/corporate quote requests. Public catalogue reads use bounded caching and reused upstream connections; Redis enables shared cache and rate limiting.

Production startup runs schema validation/migration once before launching Uvicorn through `python -m app.start`. This also works on Render free services, which do not support a separate pre-deploy command. Default worker count is one; `WEB_CONCURRENCY` can override it. Use persistent PostgreSQL for customer data.

After deployment, run `python verify_deployment.py https://cc-mobile-1.onrender.com` to check that Club routes and database readiness are available. See [the 8 October diagnosis](../docs/SHOP_CLUB_FIX_2026-10-08.md).

These features require deployment and the applicable WooCommerce/Redis configuration. Google identity, password email delivery, authoritative delivery slots, quote deposits, remote push campaigns and native payment-provider calls are not implemented by this release. Website checkout remains the payment authority.

See [the release checklist](../docs/ENHANCEMENT_RELEASE.md) for defaults, server environment variables, API operations, validation limits and unfinished roadmap work.

## Celebration features for the app checkout

Deploy the API before distributing the updated app. Install the pinned backend requirements including Pillow. The existing `python -m app.start` command creates the additional tables. Keep hosted test checkout isolated from live Odoo and payment credentials.

| Area | Behaviour and verification |
| --- | --- |
| Orders → Plan another order | Complete an order, choose a reminder date and frequency, then open My usual. Review in bag rechecks current products and prices. The customer confirms each purchase. Scheduling never places an order or bills a card. |
| Gift order → Send a surprise | A paid gift with a message can generate a link that expires in seven days. Creating another link or disabling the link invalidates the old one. Anyone with the link can read the message. Keep gift paths out of analytics and redact them from access logs. |
| Profile → Issue a gift card | Admins issue a single-use voucher to an existing customer email with a unique approval reference. Retrying that reference cannot issue a second voucher. Customers choose it from checkout offers. The merchandise subtotal must cover the entire value. Delivery is separate. This does not sell or recharge stored value. |
| Order feedback | After receipt confirmation and a rating, attach a cake photo. The customer can replace or remove it. Authorised staff can inspect photos under Profile → Customer cake photos. Images are re-encoded without metadata and are excluded from public product galleries. |
| Reminders | The notification worker and signed-in app check due reminders using Nairobi dates. Saved birthdays and anniversaries use seven-day and two-day notices with marketing consent and Club reminders enabled. Bag recovery also requires consent. The app checks when opened. Delivery while the app is closed requires a running worker and a separately configured notification channel. |
| Stock | For individual stock items only, include the integer Odoo product variant ID in the Odoo product feed as `stock_product_id`. The integration user needs read access to `product.product.free_qty`. Quotes and new orders check company availability. Leave the field absent on made-to-order cakes. This is a live read, with no remote stock reservation. |
| Cake Studio | Inspiration offers editable design suggestions when the existing concierge is configured. Only the chosen occasion category and budget go to the design service. The expanded DIY preview can layer a 3D cake on the camera. The scale is approximate. No camera frames are submitted. |

Run `python -m pytest tests/test_celebration_upgrades.py -q` using the isolated test database. Before release, verify the camera, date pickers, sharing and photo selection on physical Android and iOS devices. Check stock changes against the Odoo test company before enabling stock checks in production.
