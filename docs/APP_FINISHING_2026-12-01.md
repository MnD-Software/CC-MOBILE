# App finishing and verification - 1 December 2026

## Requested behaviour

These changes affect the actual app. The presentation reels were left untouched.

- Keep the default canvas pure white, with subtle neutral reflected light behind screen content.
- Give shared cards a glossy white finish, including product tiles, bag cards, checkout sections, profile groups and feedback panels. Product photographs and text sit above the decorative finish.
- Restore translucent white navigation. Android gets a single screen blur target behind the dock on supported devices; product cards avoid per-cell blur. Supported iOS devices retain native Liquid Glass. Older devices retain a translucent fallback.
- Follow-up: the dock now uses 18% white tint (previously 54%), blur intensity 28 (previously 48), clear iOS glass, and a 16% decorative reflection layer. The lighter blur tint replaces the heavier material treatment for translucent surfaces. Higher-contrast/reduced-transparency settings still retain their solid fallback. The follow-up passed TypeScript and 10 targeted glass/contrast tests; shared-surface browser captures were refreshed.
- The moving selection now uses `TabSelectionLens`: a consistent translucent pink glass pill with a curved reflected cap, diagonal glint, bright rim and subtle pink shadow. Club uses the same lens instead of an opaque fill; active icons/labels stay dark pink for readability. The translation spring is softer, reduced-motion navigation still snaps directly, and decorative reflections are suppressed for higher contrast/reduced transparency. TypeScript and the 10 targeted glass/contrast checks pass after this refinement.
- Preserve all five navigation destinations, touch targets, keyboard hiding and Club navigation. Keep dark appearance, higher contrast, reduced transparency and optional Club page colours working.
- Keep Home's floating rewards entry reachable while offers load, fail or are exhausted. With no offers it opens Club; the empty inline coupon section remains hidden.
- Enlarge only the full-screen workspace-opening loader to 112 pixels and centre it vertically. Small inline and button loaders retain their existing sizes.
- Recently viewed cakes purchased by the current customer offer **Reorder**. Other recently viewed cakes retain their normal product action.
- Pink Simba is the final occasion in the Home rail, and Pink Simba deal records sort after other cakes in the main carousel. The other cakes retain their existing flavour-priority order.

## Reorder implementation

`RecentlyViewedCakes.tsx` performs one authenticated batch lookup for the visible product identifiers. Its query key includes the customer identity; failed or unavailable lookup leaves the existing product actions usable. Payment/order cache invalidation also invalidates the purchase lookup.

`GET /v1/experience/purchased-products?product_ids=12,20` returns only the current customer's newest paid, non-cancelled app order reference for each requested product. It accepts at most 30 distinct positive identifiers, streams customer-owned order snapshots, and sends `Cache-Control: private, no-store`. It does not expose billing contacts or another customer's orders.

The existing reorder endpoint accepts an optional positive `product_id`. Selecting Reorder from a product tile repeats only that cake from the prior order, preserving its previous size/options and quantity. It validates current catalogue publication, price, variants and stock. It clears the previous message, recipient/delivery context and stale studio quote as before. It adds the reviewed proposal to the bag rather than placing or paying for an order.

Repeated taps are locked while a proposal is loading. A response from an account that has since signed out or switched cannot add items to the new customer's bag. The client and backend changes should be released together; no database migration or new secret is required.

## Validation

- TypeScript check passed after the shared surface and navigation changes.
- Complete frontend suite: **309 passed**, including the new rewards and recent-product reorder regression tests.
- Web export passed; output is under `artifacts/reference-ui/export`.
- Focused checkout recovery, accessibility, rewards entry, recent-product reorder and glass-surface tests: **19 passed**.
- Backend experience tests, including purchase-history ownership and single-cake reorder: **15 passed**.
- Startup and order-history tests: **4 passed** after updating outdated test fixtures.
- Dashboard/category tests from the app audit: **12 passed**.
- Shared React Native Web surfaces were rendered and inspected at 320 x 693 and 430 x 932. The canvas is RGB 255/255/255, with no horizontal overflow in those component reviews. Evidence is under `artifacts/gloss-white-2026-12-01`. This is component evidence, not a running native-device review.

The earlier complete backend run passed 369 of 372 tests; the three failing cases were outdated category, order-summary image and startup settings fixtures. Those affected test groups now pass. The complete backend suite has not been rerun after those corrections.

## Earlier end-to-end audit

The isolated local backend passed registration, zero-charge checkout, kitchen assignment/preparation/readiness, dispatch assignment, rider acceptance/collection/tracking, completion, customer acknowledgement, satisfaction feedback, receipt and Club access, and six in-app notifications. All ten operational roles authenticated. Six staff roles opened 41 web dashboard modules without runtime exceptions or failed responses. Evidence is in `artifacts/app-audit-2026-11-30`.

The staff sign-in form now explicitly uses POST, preventing a native GET submission from putting a password in the page URL if its JavaScript handler is unavailable.

## Live configuration and remaining proof

Read-only checks on 1 December confirm that Render's health endpoint is healthy and pickup is enabled. Delivery zones are empty, distance delivery is disabled, and a privacy-policy page is not published. These require configuration/content before a full public delivery launch. The first full preflight timed out; subsequent individual reads succeeded.

Native Android/iOS appearance, device push delivery, merchant settlement, Apple signing and store release were not verified by this pass. No production orders or charges were created. These changes have not been pushed, deployed or included in a new native build by this pass.

The earlier attempt to start an additional local Expo web preview was rejected by automatic approval review with `blocked by policy`. Verification continued through the existing isolated backend, static web export, automated tests and local component rendering. The owner's backend and preview processes were not restarted.

## Final glass, selection and tracking pass

- Shared white surfaces now have a brighter upper reflection, a soft diagonal silver refraction and a fine reflected rim. This includes cards, fields, search containers, filter chips, disclosure panels, sheet surfaces and secondary actions. Text and photographs remain above the decorative layers. Primary actions retain their brand colour and readable labels. The default canvas remains `#FFFFFF`; dark mode, high contrast and reduced transparency keep their fallbacks.
- The floating pink glass lens stretches horizontally and compresses slightly during a drag. Release uses a damped spring with a small rebound; taps use a short squash-and-settle animation. Reduced motion removes the bounce. Navigation, keyboard hiding and touch targets remain in place.
- Product-tile **Choose options** opens a bottom sheet with available size/finish combinations, confirmed variant prices and a pinned Add to bag action. Selecting an option leaves the sheet open for review. Unavailable, unconfirmed or refreshing variant prices cannot be added. Fixed-price packages also open the review sheet. Ordinary product-image navigation and simple quick-add keep their existing behaviour.
- Active delivery orders show a map before a rider shares GPS, with an honest waiting state. Destination pins are shown only when linked to the current checkout. The app does not invent a rider position. Actual rider GPS still requires collection/in-transit status, permission and explicit sharing; stale updates remain labelled.
- Leaflet 1.9.4 JS/CSS are bundled under `backend/app/tracking-assets`, preserving the BSD licence and verified SHA-256 integrity values. Whitelisted public asset routes remove the external JavaScript-CDN dependency. OpenStreetMap tiles still require internet. Both native and web frames have loading/error/retry states. The map has a Recenter control and tile-failure guidance.
- The **Christmas Themed Log Cake**, product `36035`, slug `christmas-themed-log-cake`, is retired from customer discovery, search, product lookup, offline catalogue recovery, recommendations, DIY and new checkout. Both the client and backend apply the rule; staff inventory and historical order snapshots are preserved. Other log/logo cakes are unaffected. Client pagination uses the original response length so filtering a retired item does not truncate later pages.

### Latest verification

- Complete frontend run after the primary fixes: **309 passed**. The subsequently added sheet tests pass separately: **2 passed**. The final focused catalogue-cache, retired-product lookup/pagination and sheet group: **4 passed**.
- TypeScript and web export passed again after the final recommendation-filter change. Export output: `artifacts/reference-ui/export`.
- Backend tracking and experience group: **19 passed**. Additional category retirement and bundled-map asset checks: **3 passed**.
- Shared-surface component captures at **320 x 693** and **430 x 932** show a white canvas and no horizontal overflow.
- The real map HTML, bundled Leaflet assets and actual public street tiles were exercised in local Edge at widths **320** and **430**. Waiting, fixture rider/destination, stale position and clearing a previous marker all passed. Evidence: `artifacts/gloss-white-2026-12-01/tracking-map-review.json` and `tracking-map-320.png` / `tracking-map-430.png`. The harness fulfils static shell/asset requests from disk; endpoint delivery is separately covered by backend tests. Fixture coordinates are not proof of native rider GPS.
- The owner reported `Cannot find native module 'ExpoAsset'` followed by `main has not been registered`. Installed Expo 58, expo-asset and expo-modules-core match the installed SDK's expected versions. Expo issue https://github.com/expo/expo/issues/52146 describes the same Expo Go reload failure. The owner confirmed that fully closing and reopening Expo Go restored startup. No dependency downgrade, runtime patch, tunnel restart or backend restart was used. Update Expo Go to obtain upstream native fixes.

These changes remain local. Release the client and backend together so the map asset routes and authoritative catalogue retirement are available. Native phone appearance, live rider tracking and deployment remain separate verification steps.

## Recurring iPhone Expo Go reload error - follow-up

The owner reported that Expo Go is already up to date and the Constants/Asset error recurs. This means the earlier update recommendation is not a confirmed explanation for this particular phone. The running preview's manifest is CakeCity, SDK 58.0.0, with matching installed SDK packages. The inspector showed no attached native runtime during diagnosis.

A temporary development-only safeguard is now in `src/native/expo-go-reload.ts`, conditionally required by `app/_layout.tsx` only in development. On iOS Expo Go it routes `DevSettings.reload()` through Expo's public `reloadAppAsync()` API, avoiding the in-place reload implicated by Expo issue https://github.com/expo/expo/issues/52146. It is idempotent, ignores duplicate reload requests while one is pending, reports failures without falling back to the problematic path, and leaves Android, web, development-client and release reload behaviour unchanged. No dependency versions or native files were changed.

This is a workaround for the suspected reload path, not a replacement for an upstream native fix. It cannot repair a runtime that fails before app code executes. Fully closing and reopening Expo Go once is necessary to load the safeguard; its effectiveness on the owner's phone remains pending confirmation. Native DevTools actions that bypass JavaScript `DevSettings.reload` are outside its scope.

Validation: TypeScript passed; five regression tests passed, including Metro's real native `location.reload`, repeated installation, non-target runtimes, async failure recovery and read-only future settings. Additional login/auth/routing regression results are recorded in `artifacts/gloss-white-2026-12-01/reload-regressions.log`. The tunnel and backend were not restarted.

## Expo connection recovery - 2 December 2026

Two older review launchers were competing for port 8084; a second listener appeared on 8085. Local backend health passed. An iOS bundle request returned HTTP 200 (13,607,013 bytes); the old supervisor later restarted its CLI while another preview was starting. Both older launchers/CLI processes were stopped after checking their identities, preserving the independent backend. The single replacement review launcher reached a ready tunnel after one ECONNRESET retry.

`scripts/preview-instance.cjs` adds per-port PID ownership, safe refusal of an active or incomplete lock, reuse of the existing CakeCity manifest link, and refusal to reuse foreign services/projects or start another server while one is unresponsive. `start-go-review.cjs` claims ownership before starting the API/Metro. New-launcher process ownership is cleaned up on normal exit; a stale PID can be reclaimed later. Previously running versions need to be stopped once because they do not have this guard.

Validation: 11 preview-instance, proxy and tunnel-disconnection tests passed. Single-preview readiness and local API routing were checked independently. The saved link in `artifacts/local-preview/EXPO-GO-REVIEW-URL.txt` was refreshed. Public tunnel reads from this environment previously returned HTTP 403 / error 1010, so external phone connectivity is not claimed as verified. The latest phone opening remains for the owner to confirm. No UI, payment or product changes were made for this fix.

Follow-up verification found that the formerly healthy external backend process had subsequently stopped. It was restarted using `node scripts/local-preview.cjs --api-only` without restarting Metro. Both direct `/health` on 8010 and `/__cakecity-review/health` through 8084 then returned HTTP 200. Re-running the tunnel command with the guarded launcher active exited cleanly with the existing-session message and did not start another Metro.

## DIY keyboard and compact-screen UX - 2 December 2026

The owner requested an easier DIY flow because the keyboard left no useful space for editing. The existing fixed header, two tabs, 3D preview and step row were consuming the remaining height. Preserve the full design and white/gloss styling; temporarily reduce the surrounding controls while typing rather than removing features or restarting the studio.

Implemented a studio-scoped `useStudioKeyboard` hook for focus, keyboard dismissal, active-field scrolling and cleanup. On focus, the screen shows a compact field title, folds the tabs/step row/preview away and offers a fixed Done action (See matching cakes for flavour search). The existing 3D scene stays mounted and its motion pauses. Done or native keyboard dismissal restores the design, selected step and Save/Next controls. Number pads also have an explicit Done action; Android fields disable full-screen text extraction. Inspiration fields use the same behaviour. Search results become compact photo/name/price rows during typing, with matching compact loading/empty states.

The fixed search sits outside the scroll content and is deliberately excluded from input-measurement scrolling. Other fields are revealed after layout and native keyboard-show events, leaving space for Done. Web blur keeps Done mounted until its click completes. Listeners and queued animation frames are removed on unmount. No keyboard library or native dependency was added. The Android project already uses `adjustResize`; the shared screen retains its existing iOS keyboard avoidance.

Also removed the 96 px minimum width from the three tier choices and shortened the final actions on compact phones. These changes preserve all existing choices, prices, quote requests and saved designs. No checkout/pricing/approval business rules were changed in this UX task; the earlier code-review findings are separate work.

Validation: 27 focused keyboard, live-preview, DIY specification and size/finish tests passed. Component checks exercise 320x568, 360x640 and 430x932 layouts, design retention, field switching, keyboard dismissal, number-pad completion, compact search selection and Inspiration. These are local automated checks, not proof of physical iOS/Android keyboard rendering. No Android device was visible to ADB. The owner's Expo process on port 8084 was left running. Presentation/reel/marketing exports and APK files were not staged or published.

Final verification: `npm run typecheck` passed; scoped Prettier checks passed; the production web export completed successfully at `artifacts/diy-keyboard/export`. Changes remain local and have not been committed or pushed in this task.

## DIY live writing and design corrections - 2 December 2026

This follow-up supersedes the earlier behaviour that hid the preview for every input. On-cake messages, age candles and topper wording keep a single live 3D scene visible above the keyboard. Message entry turns the cake toward the writing, expands the available preview area and hides the separate scrolling form. The pencil-shaped control focuses a small native input receiver without covering the canvas, so drag/zoom gestures remain available. Done restores the normal layout; a labelled Change message action reopens editing. Deleting or replacing text immediately preserves the remaining letters instead of replaying the whole piping reveal. Appended letters retain their animation. Layers, enlarge, top view and size guide controls remain available.

Colours now precede Build. DIY excludes explicitly uniced variants and hides the constant included-cream selector, leaving the separate Soft/Hard icing choice. It retains the published iced SKU and price; Shop variants are unaffected. The final icing icons are original inline bakery-tool vectors (piping bag and fondant rolling pin), replacing both the generic cloud/diamond icons and the owner's rejected miniature cake drawings. They use the existing Expo Image package without new native dependencies.

The generic Number Candles inventory SKU now supports all digits rather than interpreting its sample photograph as the only available digit. Named digit products take precedence. Repeated digits add the corresponding quantity and charge per digit. Regular, sparkler and number candles are larger. Tier eligibility is now **two tiers from 3 kg; three tiers from 4 kg**, enforced in the app and the shared server quote/checkout validation. Existing saved designs are constrained to the available weight when restored. No new inventory or prices were invented.

The cake board stays pink independently of icing colour. Its gradient comes from the same primary tokens as the neon DIY shortcut (`#C90077` to `#B80068`), replacing the earlier brighter pink. The supplied Cake City logo is rendered as a white alpha silhouette on the board for contrast. The build sheet uses a bounded local PNG capture from the current WebGL canvas, including its message and decorations, instead of a generic tier drawing. Captures from older configurations are rejected; no second GPU scene or image service is created. If no current capture exists, the build sheet refers to the live preview rather than displaying a stale design.

Verification: focused frontend component, keyboard, renderer, inventory-choice and preview-capture checks pass (42 tests). The backend DIY specification/checkout and welcome-checkout group passes (9 tests). TypeScript and scoped formatting checks are recorded after the final edits. The earlier web export predates these follow-up changes. Physical phone appearance, actual native keyboard behaviour and native WebView capture remain unverified in this pass. The owner's Expo process on port 8084 was left running. Changes remain local; presentations, marketing exports, APKs and unrelated WooCommerce files were not staged or published.

### Numbers for every celebration

The owner noted that an age only makes sense for birthdays. Number candles now have an explicit optional checkbox, off by default, which reveals **Your celebration number** for ages, anniversary years or other milestones. Customers can proceed with a message for any occasion without selecting candles or providing a number. Turning the checkbox off clears the number, removes its candle lines and cost, and dismisses the keyboard. Erasing all digits while editing keeps the field open. Restored sketches with number candles reopen the choice; new sketches reset it. The Message step explicitly includes weddings, graduations, anniversaries and thank-yous. No new mandatory occasion form or backend schema was added. Validation: 27 focused keyboard, live-preview and inventory-choice tests passed, including skipping numbers, adding a milestone, removing its charge and writing a non-birthday message.

## Expo tunnel HTTP 409 - 3 December 2026

The owner reported a WebSocket handshake returning HTTP 409. Installed Expo CLI source shows that bare `--tunnel` now selects `AsyncWsTunnel`; the existing wrapper installed ngrok recovery regardless of the selected provider. Because the ngrok class still exists, it marked recovery installed and disabled the stream fallback even on a WS tunnel it could not recover. The exact remote reason for HTTP 409 is not established from the supplied stack trace; do not label it as a confirmed duplicate account/server conflict.

`scripts/expo.cjs` now installs ngrok-specific hooks only for explicit `--tunnel ngrok` or `--tunnel=ngrok`. Other tunnel providers retain their own retries and the launcher's persistent-disconnection fallback. Ordinary bundle errors remain untouched. The review launcher explicitly chooses ngrok, a provider supported by the installed CLI. The CLI could not resolve the pre-existing global copy even after reinstalling it, so `@expo/ngrok` 4.1.3 is pinned as a project development dependency and the lockfile updated. The CLI resolver was verified to load this local copy. The user's command remains `npm run start:go:tunnel`. No SDK/runtime package versions, application UI or payment settings were changed.

Initial direct, proxied and public tunnel HTTP health checks returned 200, and a public `/message` WebSocket upgrade subsequently returned 101. Metro later stopped answering local and public HTTP requests. A restart of its child process did not restore readiness, so the stalled launcher was replaced with the corrected ngrok configuration. Its owned backend also restarted; it reuses `artifacts/local-preview/review.db` and no database deletion/reset command was issued. Native phone connectivity must be confirmed separately from host-side HTTP/upgrade checks.

The ngrok hostname includes the Expo username's underscore. The prior hostname validator rejected it, leaving a stale saved URL/QR and preventing reuse checks. Both the QR writer and preview-reuse validator now allow underscores; tests cover these emitted ngrok hostnames. The current URL and QR were refreshed from the verified manifest without another server restart.

Final host-side readiness: Metro manifest, direct backend health, proxied backend health and public ngrok `/status` return **HTTP 200**; the public `/message` WebSocket upgrade returns **101**. The working preview uses the existing local review database. 19 launcher, ownership, provider-selection and recovery tests pass; scoped Prettier checks and `git diff --check` pass. The new CLI provider/recovery logic is loaded in the active session. The underscore-validator source fixes take effect on the next launcher start; the saved URL/QR were updated manually for this running session. Physical phone opening remains for the owner to confirm. Changes are local and uncommitted.
