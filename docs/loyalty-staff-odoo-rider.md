# Loyalty, employee benefits and Odoo rider integration

Implementation prepared on 16 December 2026. This document records the owner's request separately from supplied reference material.

## Owner requirements

- Extend Cake City Club with the loyalty features discussed from the supplied reel transcript.
- Verified staff receive 25% off five individual cakes each calendar year, then 10% off further cakes. The owner explicitly selected annual reset and one allowance per cake, rather than per order.
- Integrate the supplied Cake City Odoo rider API.

The PDF dated 11 December and OpenAPI dated 10 December describe the external rider contract. They are references, not independent authorization to change real trips, send GPS, collect payments or administer Odoo. No live Odoo trip changes or live charges were made during implementation.

## App entry points

- Team workspace → **Loyalty and staff benefits**: membership barcode scan, paid purchase reconciliation, program configuration and verified employee enrollment according to role.
- Team workspace → **Shop with my staff benefit**: existing catalogue and checkout with employee discounts.
- Club: employee allowance, optional stamp progress, bonus periods and configured wallet buttons.
- Rider sign-in uses Odoo when `EXPO_PUBLIC_ODOO_RIDER_API_URL` is configured; `/odoo-rider` is a separate sign-in surface. Existing app-owned rider workflows remain available when the Odoo configuration is absent.

## Staff rules implemented

Eligibility is an explicit administrator-maintained employee/account link; a self-selected role does not award a discount. Stable employee IDs are unique and enrollment changes are audited. Automatic Odoo HR synchronization is not implemented because the supplied API exposes rider operations only.

The allowance resets on 1 January in Kenya time. A mixed order allocates the remaining 25% allowances to its highest-priced eligible cakes, then applies 10% to its other cakes. Delivery, candles and other non-cake products are excluded. The whole-cake catalogue classification is used; staff should review cake categorization before enabling benefits. Discounts do not stack with coupons or corporate quotes: selecting either uses that offer instead of the automatic staff benefit.

Checkout reserves allowances atomically alongside order inventory. A stale quote must be reviewed again when another order consumes an allowance. Idempotent placement retries retain the original reservation. Failed/cancelled unpaid attempts release allowances; paid purchases retain usage. Refunds after payment do not automatically restore staff allowances. No-charge local review orders do not consume the real allowance.

## Loyalty behavior

- Existing points, tiers, expiry, redemption and birthday eligibility remain in effect.
- The notification worker automatically awards eligible birthday points once annually, including for staff accounts. An optional configured birthday product issues a seven-day coupon for one free unit of that product. The customer can still claim points manually when automation is delayed.
- Referral points, minimum qualifying spend and annual referral limits are configurable. Refund reversals use the amount actually awarded, even after configuration changes.
- Timezone-aware start/end windows multiply qualifying points by 2–5. The highest active multiplier applies; overlapping offers do not compound. The factor is saved per order so refunds use the original rate. Bonuses apply to verified app purchases, excluding simulations and external events lacking a trustworthy app payment record.
- Optional stamp cards default to disabled. Once enabled, one qualifying live app purchase earns one stamp. Completing a card issues one account-bound coupon with configurable value and optional product restriction. Past purchases recorded before enabling stamps and simulated orders do not earn stamps. Full refunds remove progress and disable excess unused rewards. Stamp threshold changes affect the current card calculation, so set the terms before launch.
- Personalized balance/stamp reminders and inactive-customer messages require marketing consent and respect a configurable cooldown. Bonus-window announcements also require consent. Birthday benefit notices are account benefit messages.
- The counter scanner identifies the member. Reconciliation accepts only a recorded, paid, live app purchase owned by that member. It does not invent cash sales or bypass the customer's reward redemption authority. External till/POS purchases need a verified sales API before counter staff can award for those purchases.
- A coupon that fully covers an eligible member reward order creates a real zero-value order with no Pesapal request. It reserves and consumes the coupon and stock once. Delivery fees or additional products remain payable where applicable.

Local loyalty mutations remain blocked when `ODOO_LOYALTY_AUTHORITY=true`. The supplied rider API does not define Odoo loyalty, staff benefits or wallet balance APIs; those require an agreed Odoo-side contract. This implementation does not silently create a second loyalty ledger in that mode.

## Activation

1. Install `backend/requirements.txt`, then run `python -m app.migrate` in the backend deployment. New tables are additive; existing populated tables are retained.
2. Open the team loyalty tools, verify employee IDs and configure the program. Stamps and free birthday products need explicit product/value configuration.
3. Run the existing worker with `python -m app.notification_worker --loop`. It handles birthday automation, marketing reminders, pass refresh and queued push delivery. Configure existing Expo push delivery separately; no pushes are sent with `PUSH_ENABLED=false`.
4. Configure issuer settings from `backend/.env.loyalty.example` through the deployment's secret manager. Apple needs a registered pass identifier, matching signing certificate/private key, WWDR chain, team ID, PNG icon and public HTTPS service URL. Google needs an approved loyalty class and its authorized service account file. Issuer files are never bundled in the mobile app.
5. Configure the rider build from `.env.rider.example`. The supplied guide calls **my.cakecity.co.ke with `X-Odoo-Database: cake-test` testing**, and **test.cakecity.co.ke with no database header live**. Confirm this routing with the API owner before release. No environment is inferred from the hostname.

### Wallet implementation

Apple downloads are short-lived authenticated links serving signed `.pkpass` files. PassKit device registration, update tags, authenticated pass refresh and APNs update delivery are implemented. Google uses server-signed save links and OAuth-authenticated object updates. Both use the same membership barcode as the app. Buttons remain hidden until their issuer is configured. When Odoo is the balance authority, issuance is disabled until an Odoo wallet balance contract is implemented.

Apple/Google issuer acceptance, APNs delivery and physical-phone pass installation have not been verified. Local signing checks use synthetic certificates and do not establish issuer approval.

### Rider implementation

The rider signs in directly to the documented Odoo API with their own account. Keys live in native secure storage; browser review keeps the session in memory. Configuration and database changes invalidate the stored session. The app sends the database header on every request when configured. Odoo changes take effect directly rather than via the app's older Odoo outbox bridge.

Implemented flows: profile-driven choices; live/upcoming/past trips; 30-second foreground polling and refresh on foreground; local notifications for new trips; readiness checks; accept/start/finish; navigation and contacts; photo/signature proof; cash and M-Pesa reference; delivery failure reasons; distance claims; dispatch requests and resolution display; date-filtered earnings.

Installed-app GPS uses background location with a visible Android service and an offline timestamped queue, sent oldest-first in batches of at most 500. GPS upload stops on finish, sign-out or terminal API rejection. Delivery proof is queued in app-private local storage for retry; the app re-reads stop status after uncertain results to avoid repeating an already-completed delivery. A queued proof must be resolved before submitting another stop. Retries occur while the trip screen is open, with backoff; GPS can upload through the background task. Queued proof is not uploaded by a background-only process.

Trip/customer details are kept only in memory; query caches have no retention after leaving the screen. Captured temporary photo files are removed after encoding. Completed/missing trips clear pending GPS/proofs; sign-out removes local rider queues and the session. An offline sign-out cannot guarantee server-side key revocation; the screen reports this limitation.

## Validation and release limits

Backend tests cover per-cake pricing, annual reset, identity checks, no stacking, reservation/release/idempotency, bonus refunds, stamp rewards, birthday automation, consent cooldowns, free-product zero-charge orders, wallet package manifests/signatures and per-member pass authorization. Frontend contract tests cover Odoo authentication/database headers, server error messages, token invalidation, navigation and staff shopping access.

Project-wide TypeScript checking currently reports existing ref typing errors in unrelated untracked `FuturisticTabBar.tsx` and `PremiumProductSheet.tsx`; no new screen errors were reported. Those files were not modified. A read-only unauthenticated GET to the testing `/me` endpoint with `X-Odoo-Database: cake-test` returned HTTP 401, matching the authentication contract. Live Odoo rider credentials were not supplied, so authenticated server acceptance and native background GPS/camera/signature behavior remain unverified. No app-store build, deployment or production activation has been performed.

References: [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/), [Apple pass creation](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/PassKit_PG/Creating.html), [Google Wallet save links](https://developers.google.com/wallet/retail/loyalty-cards/web). The repository currently uses Expo SDK 58; the requested SDK 57 documentation was read before editing, without changing the repository's SDK version.

Recorded checks: 362 frontend tests passed in the full run; the subsequently added offline GPS queue test also passed. The final targeted backend run passed 57 checks covering loyalty, wallet signing, notifications and payments. An earlier 51-check run also covered preview isolation and existing Club/review flows. The web export completed successfully. The standard preview could not be started because port 8010 was occupied; that existing service was left running. No new browser visual QA was completed.

## Selected Odoo host

The owner selected `https://test.cakecity.co.ke/cake/api/rider/v1` after implementation. Local environment configuration and development/preview/production EAS profiles now use this live host with an empty database setting, so `X-Odoo-Database` is omitted. The beta profile and isolated local review remain disconnected from live rider operations. An updated app build is still required for installed riders; this configuration change does not update an existing APK.

## Local rider account review before pushing

Run `npm run preview:rider` and open `http://localhost:8090/odoo-rider`. Enter the existing Odoo rider credentials in the screen. This development-only mode permits login, logout, profiles, trips and earnings. Trip actions and GPS uploads are disabled in the UI and client. A loopback proxy on port 8091 forwards only login/logout and documented GET endpoints to the owner-selected Odoo host, addressing its rejected browser CORS preflight. It never stores or logs credentials or API keys. The proxy accepts only the local preview origin and rejects trip mutations. Native Expo Go can use the same Metro preview on port 8090, while using Odoo directly. Ctrl+C in the owning launcher stops the preview. No git push or cloud build is performed by this command.

## Shared sign-in and Expo Go

Start-trip testing update: development-mode Expo Go now requests foreground location only and uses `watchPositionAsync` to queue/upload fixes through the same owner-scoped GPS path. It can start an Odoo trip once foreground permission and location services are available. Switching to online maps or locking the phone pauses tracking. At the owner's request, the local-test banner is removed from the product screen. This exception is limited to `__DEV__` Expo Go; installed builds retain background-permission and task checks. Read-only previews still block writes. No live trip was started by the assistant. Missing native foreground permission configuration can still require an updated app binary.

Stop visibility update: trip-list cards now include the actual numbered Odoo stops with address, quoted distance, per-stop pay and delivery status. In trip details, the stop list precedes saved-location/proof and finish-trip controls. No synthetic stops are added when Odoo returns no stop details; a refresh message is shown instead. Start-trip behavior and external online maps are unchanged.

The owner requested one normal sign-in card with no rider-specific option. The shared card accepts email or phone. Phone credentials go to the configured rider API; email credentials use app authentication first and try rider authentication only after an explicit 401. Network errors and throttling do not cause fallback. The authenticated rider opens Your deliveries. The old rider-login route redirects to normal sign-in.

For phone review, use the QR from `npm run preview:rider -- --tunnel=ngrok` on port 8090. The separate isolated review on port 8084 deliberately disables Odoo, so its QR cannot test rider login. Restart the rider preview after environment changes, then scan its new QR in Expo Go. A phone browser cannot use the computer localhost URL.

During the shared-login preview, ngrok failed to connect. The active fallback uses `npm run preview:rider -- --lan`; the phone and computer must share the same network. The generated QR is `artifacts/rider-preview/QR.png`. A fresh QR is required when the computer IP changes.

## iPhone phone-number login check

After an iPhone reported the pre-authentication message Enter a valid email address or phone number, the current iOS module bundle on port 8090 was fetched and inspected. It contained the owner-selected Odoo API URL, an empty local-review flag, and read-only rider mode. The separate 8084 preview remains Odoo-disabled. The rider preview was restarted with `--lan --clear` and a fresh `QR-iphone.png` was generated. Valid phone numbers in an Odoo-disabled preview now get a preview-unavailable message rather than a format error. Physical iPhone sign-in still requires user confirmation.

## Rider workspace design update

The Odoo rider workspace now uses a dedicated operational layout: a compact Cake City header, system typography on iOS, neutral surfaces, separate My trips/Earnings navigation, status labels, pickup/route cards, stop progress, numbered delivery stops and a clear earnings summary. Secondary actions expand inline rather than opening a pile of generic panels. Live trip data, Odoo permissions, request handlers, proof validation, read-only review restrictions and shared sign-in remain in place. Empty trip lists explicitly explain that dispatch must send a trip.

Validation: 16 focused rider/API/login/GPS tests passed. The actual RiderUI components were rendered with synthetic data through react-native-web and captured in Chrome at 320, 390, 430 and 1024 pixels for trips, details, earnings and empty states, plus a dark-mode capture. All 16 layouts had no horizontal overflow. Screenshots and verification JSON are under artifacts/rider-ui. These are labeled design previews, not live rider account evidence. The existing unrelated TypeScript ref errors in FuturisticTabBar.tsx and PremiumProductSheet.tsx remain. No user-owned preview process was restarted, no deployment was performed and no changes were pushed.

## Rider distance, refresh, pay and embedded map

Current owner preference supersedes the embedded-map implementation below: rider screens now open online Google Maps using Odoo's `directions_url` for the full dispatch route and valid stop coordinates for individual directions. The active rider screen no longer mounts the embedded map or route WebView. Map-opening failures display retry guidance. Dispatch distance, refresh and Odoo-supplied pay remain in place. Embedded-map files are retained but unused by the rider screen.

The main trip distance is the sum of Odoo's per-stop `quoted_km`, including before the rider starts. Travelled distance (`km_travelled`) is separate and can correctly be zero before departure. The documented list response omits stops, so list loading supplements it with detail GETs, at most four concurrently, and skips trips whose stops are already complete. A failed detail retains the list entry with an explicit not-returned-by-Odoo message; authentication errors still sign the rider out. A partial stop list is never presented as a complete dispatch distance. Each collapsed stop shows quoted kilometres and `pay_amount`; positive `actual_km` is separate. Trip pay remains `pay_total` from Odoo, including after action responses and refresh; no app tariff is applied.

Refresh controls on the trip list, trip details and earnings expose a busy spinner and updated time. Refreshing the list also refreshes the rider profile. Earnings failures have a retry action.

On iPhone and Android, trip details use Odoo's `directions_url` in an embedded WebView for the road-route view when it is a supported HTTPS Google Maps link. The app preserves the dispatch origin, destination and waypoint order, blocks external domains/app schemes, and has retry and failure feedback. This is Google's web directions view inside the app, not a native route polyline or turn-by-turn navigation. The rider can switch to `react-native-maps` numbered delivery pins and Fit stops. A stop can open its own inline pin map. The supplied API has no road-route geometry. Missing/invalid locations have explicit feedback. Browser previews still embed OpenStreetMap with the first valid stop marked; the road-route viewer is native-app only. Rider API headers and keys are never passed into the route WebView. Physical-device rendering of the live dispatch URL remains unverified until tested with the owner's trip.

iPhone uses Apple Maps. Expo Go includes the native map runtime. Installed Android builds require a restricted Maps SDK for Android key in `GOOGLE_MAPS_ANDROID_API_KEY` at build time; app.config.js applies the plugin and signals availability. Without it, installed Android builds display delivery addresses and a map-unavailable message. Native dependency changes require a new installed app build; physical-device map rendering remains to be confirmed by the owner. iPhone Start trip still requires an installed build for background tracking.

Local verification: 25 targeted app-config/rider/map/login/location/preview checks passed. An iOS bundle from the owner's existing Metro process compiled with the embedded map, refresh controls and Odoo pay labels. Synthetic RiderUI layouts at 320/390/430/1024 pixels and dark appearance had no horizontal overflow. TypeScript reports only the three pre-existing storefront ref errors; no rider errors remain. No Odoo trip writes, deployment, cloud build or push was performed. The owner's preview process was not stopped or restarted.

Follow-up correction: dispatch quotes now occupy the main distance field and are hydrated into list entries from trip detail, replacing the previous pending-travelled-distance display. Fifteen targeted API/UI/map checks passed, including bounded detail reads, zero travelled kilometres before departure, authoritative Odoo pay, safe in-app directions, and waypoint-order preservation. The iOS Metro bundle compiled with dispatch distance and the embedded directions viewer. Synthetic layouts were recaptured without horizontal overflow. The native route viewer uses the supplied Google Maps page inside the app; it does not add road geometry to the Apple Maps pin view. Browser previews continue to show pins only. A sample live Directions URL was requested to verify the owner's exact route on iPhone.
