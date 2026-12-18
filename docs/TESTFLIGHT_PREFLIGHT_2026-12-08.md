# Cake City TestFlight preparation - 8 December 2026

Status: local preparation and validation complete; hosted sandbox setup and native acceptance remain open. No cloud build, deployment, or Apple signing performed.

## Release choice

The owner selected an isolated sandbox beta and confirmed the existing hosting
uses the free plan. Keep Expo SDK 58 and use SDK 58 documentation for installed
APIs after reading the SDK 57 reference required by AGENTS.md. No SDK downgrade
is required by that instruction. The candidate app version is 0.3.5; EAS uses
remote build numbers and auto-increments the beta build number.

The `beta` EAS profile uses store distribution, the `beta` update channel, and
the `preview` environment. It deliberately has no committed API URL. Missing
HTTPS configuration or the current live API host blocks config resolution and
release checks. Never publish a production-channel update for this beta.

## Hosted evidence

Read-only inspection of https://cc-mobile-1.onrender.com found:

- Current independent app routes and DIY request fields present.
- Database ready; catalogue nonempty; app-owned Pesapal API 3 contract present.
- Payment environment reports live, but hosted no-charge checkout is enabled.
- Privacy-policy page is not published.

This live service must not be the sandbox beta endpoint. No hosted accounts,
orders, payments, settings, or data were changed. Updating render.yaml changes
the deployment template only; it does not disable no-charge checkout on the
existing running service.

The owner selected the Cake City website as the policy/support source. Final
anonymous checks returned HTTP 200 for https://cakecity.co.ke/privacy-policy/
and https://cakecity.co.ke/branch-contacts/. WordPress lists page 3 as published
with the privacy-policy slug, and its preview/page-ID URLs redirect to the
canonical permalink. Use these verified URLs in App Store Connect. The app's
public Legal screen now opens that exact privacy-policy URL and handles a link
failure. The running API's missing app-page copy is a separate issue; import or
publish the approved copy in the isolated beta backend as part of provisioning.

The published privacy content currently contains WordPress "Suggested text"
covering comments, Gravatar, cookies and website accounts. It does not describe
the mobile app's rider/background location, voice/microphone, notifications,
Pesapal order/payment processing, or mobile account closure/retention behaviour.
The owner must update the content at the selected URL to match enabled app
features before external testing. No legal policy text or retention promises
were invented or published by this preparation. Evidence is in ignored
artifacts/release-preflight-2026-12-08/website-pages.json and website-privacy-page.json.

## Provision the isolated beta backend

1. Review `backend/render-beta.yaml`. It describes a paid Starter web service;
   importing/applying it creates billable infrastructure. This preflight does
   not apply it. Select the current Git branch containing this preparation.
2. Provision a separate persistent PostgreSQL database and separate Redis
   instance. Use distinct credentials and a lifecycle that covers the entire
   beta. Do not copy production customers, orders, payment profiles, or secrets.
3. Create the beta web service from that blueprint. Set its DATABASE_URL and
   REDIS_URL to those new stores. Keep ENVIRONMENT=production so persistent
   storage, JWT, HTTPS-origin, and shared rate-limit checks stay active.
4. Keep BETA_SANDBOX_ONLY=true, PESAPAL_ENVIRONMENT=sandbox,
   HOSTED_TEST_CHECKOUT_ENABLED=false, and Odoo/loyalty/AI integrations disabled.
   Supply sandbox Pesapal consumer credentials privately on the backend only.
   Startup rejects live payment profiles, no-charge checkout, and business
   integrations when the sandbox guard is enabled.
5. Set APP_PUBLIC_URL to the actual beta HTTPS origin. Confirm callbacks and
   redirects use that origin. RENDER_EXTERNAL_URL is an automatic fallback.
6. Populate approved public catalogue assets using `python -m app.setup_store
   --if-empty` in the beta service shell. This copies public source material;
   it must not import production accounts or orders. Configure approved beta
   pickup/fulfilment rules and dedicated staff/reviewer accounts in the beta
   admin. Do not let beta orders trigger real kitchen or dispatch work.
   Register a new beta account, then grant its role from the beta service shell
   using `python -m app.manage_staff --email <beta-operator-email> --role admin`.
   Sign out and back in. Never run that command against the live database for
   this preparation.
7. Publish an owner-approved app privacy policy and support information on a
   stable HTTPS URL, and publish the matching privacy-policy app page. Do not
   treat a generated draft as an approved legal policy.
8. Configure a verified SMTP sender in the beta backend and only then enable
   PASSWORD_RECOVERY_ENABLED. Verify an actual reset email reaches a test inbox
   and that its deep link resets the dedicated test account. Automated email
   tests use a mocked sender and do not prove delivery.
9. For native push testing, configure Apple APNs credentials through EAS,
   enable backend push, and provision a beta notification worker using the
   beta database and Redis. Otherwise keep push disabled and describe the
   beta's scope accurately. Never use production device tokens or a production
   notification worker for the beta.
10. Run the read-only gate against the real beta origin:

    `python backend/verify_deployment.py <beta-HTTPS-origin> --payment-environment sandbox --require-checkout`

    Every configuration blocker must be resolved. This checks the sandbox
    guard and public contract, not delivery of email/push or payment callbacks.

Render free web services sleep after 15 minutes without inbound traffic and
can take about a minute to wake. Free Render PostgreSQL databases expire after
30 days. An always-on API and persistent database plan must be confirmed before
Apple review; a successful health request cannot prove future availability.
See https://render.com/docs/free.

## Configure EAS after the beta API exists

In the Cake City Expo project's Environment Variables settings, set
EXPO_PUBLIC_API_URL in the `preview` environment to the verified beta HTTPS
origin. It is a public URL, not a secret. Remove local-review flags and purchase
test URLs. Keep payment keys, SMTP passwords, database URLs and JWT secrets on
the backend only. The preview APK profile still pins the existing live URL;
use the `beta` profile specifically for this TestFlight distribution.

For a local release check, set EXPO_NO_DOTENV=1, CAKECITY_BUILD_PROFILE=beta,
and EXPO_PUBLIC_API_URL to that real beta origin, then run `npm.cmd run
release:beta`. This combines local configuration validation with the read-only
sandbox backend gate. Do not substitute a sample URL and interpret passing
syntax validation as a deployed sandbox. Ordinary `release:check` validates
local configuration only.

Create/reuse the App Store Connect record for ke.co.cakecity.mobile and add its
actual numeric Apple ID as `submit.beta.ios.ascAppId`. Do not invent this ID.
The individual-membership Account Holder must set up the signing credentials.
Confirm signing for the main app, ExpoWidgetsTarget extension, and
group.ke.co.cakecity.mobile. Local metadata validation does not prove valid
certificates, App Groups, provisioning profiles, or APNs keys in Apple.

After the gates above pass, the commands for the owner-authorized build are:

```powershell
npx eas-cli@latest build --platform ios --profile beta
npx eas-cli@latest submit --platform ios --profile beta
```

No build or submission was run during this preparation.

## Acceptance on signed devices

Start with the internal TestFlight group. Verify cold start and upgrade, sign
up/login/logout, recovery email/deep link, catalogue, cart persistence and
account isolation, sandbox payment success/cancel/failure/recovery, duplicate
tap protection, order history and fulfilment, account export/deletion, camera,
photos, microphone, Face ID, foreground/background location, notifications,
and widget/Live Activity updates. Check both permission grant and denial.
Test iPad because supportsTablet is enabled. Test location sharing only on a
dedicated beta trip and stop it explicitly. Keep every enabled feature
functional; disable or clearly scope features with missing providers.

Only then submit for external TestFlight review with a working reviewer login,
clear sandbox instructions, support contact and an accurate What to Test list.

## Validation results

The final frontend suite passed 361 tests. The focused backend suite passed
88 tests, including password recovery, account export/closure, catalogue,
order/payment isolation and reconciliation, notifications, deployment contract,
and beta startup safety. Its SMTP and payment providers are mocked; it uses
temporary local databases. One Starlette/httpx deprecation warning remains.
The full backend run was interrupted before completion; it is not reported as
passing. Logs are under ignored artifacts/release-preflight-2026-12-08/.

Expo's online dependency check now reports "Dependencies are up to date" for
the installed SDK 58.1.1 / React Native 0.88.1 packages. All seven existing
patches apply with --error-on-fail after updating their package versions and
refreshing the Metro patch context. App/package/lock versions are 0.3.5.

The initial npm audit reported 10 findings (1 critical, 2 high, 7 moderate).
Applying only fixes within declared package ranges changed four packages;
the resulting audit reports 5 moderate findings, with no high or critical
findings. Remaining chains are minimatch / @expo/fingerprint / expo and uuid /
@expo/ngrok. A forced audit fix proposes downgrading Expo to SDK 52; it was not
used. These remaining advisories require review; this is not a zero-findings
security sign-off.

TypeScript passed. iOS configuration introspection verified version 0.3.5,
camera/photo/location/Face ID descriptions, the main App Group entitlement
group.ke.co.cakecity.mobile, matching widget metadata and Live Activity support.
It exposed the camera plugin deleting the voice microphone description; that
setting was corrected, and reinspection confirms the required description.
Five focused config/beta tests plus two Router navigation tests passed after
updating the test harness for the installed Router's queued navigation API.

An offline local iOS Hermes export succeeded (2327 modules, approximately
6.9 MB bytecode) after rerunning with permission to write its temporary files.
It targets the local review API, not the hosted beta. This artifact must not be
submitted to TestFlight. A fresh signed beta archive must use the verified
hosted sandbox environment. The final export after the canonical privacy-link
update also passed: entry-c8127adcfe7deccdefdab92f5d29ce52.hbc. TypeScript
passed again after that update. Automated local tests do not prove Apple signing,
native permission prompts, push delivery, hosted SMTP, gateway settlement, or
always-on hosting.
