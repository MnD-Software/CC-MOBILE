# Cake City · iPhone TestFlight guide

## Build with Android's existing Render service

Use this route for the shared Cake City app. Open PowerShell in the project folder. If Expo is already signed in to the project, run just this command.

```powershell
npm.cmd run build:ios:testflight
```

If Expo asks for a login, use the Expo account with Cake City project access. When EAS asks for Apple authentication, the CEO signs in with the Apple Developer account, completes two-factor authentication and selects the correct team. Accept authorized signing and submission setup for `ke.co.cakecity.mobile` and its widget. The first upload may require accepting Apple agreements, creating the app record or authorizing an App Store Connect key.

EAS builds the signed iOS app and automatically uploads it for TestFlight processing. Open **App Store Connect → Apps → Cake City → TestFlight** once Apple finishes processing, then follow section 6 to invite testers. If only the upload fails, retry that finished build with `eas.cmd submit --platform ios --profile testflight --id BUILD_UUID` after correcting the error.

The `testflight` profile inherits Android preview's Render API and rider configuration. It uses its own update channel. No new Render service, preview variable or sandbox setup is needed. Both platforms share accounts, orders and the server's current payment settings. Treat orders as real and use dedicated test accounts. No cloud build starts until you run the command.

## Optional isolated sandbox

The remaining setup instructions apply only to a separate sandbox using the `beta` profile. Skip them for the shared build above.

This guide takes the first internal pilot from Windows to an installed iPhone app. The build uses Expo project `@marcos_noel23/cakecitymobiledev`, app version `0.3.5`, bundle ID `ke.co.cakecity.mobile`, the `beta` build profile and the `preview` EAS environment. EAS assigns the build number remotely. The CEO signs in to Apple personally. Keep passwords, codes, keys and database URLs out of messages, Git and Expo public variables.

## Individual Apple Developer membership

Use the paid Apple Developer Program membership, with two-factor authentication enabled. For an individual membership, only the Account Holder can generate the initial signing credentials. An invitation to App Store Connect does not grant this permission. The Account Holder enters Apple credentials directly in the signing prompts; `eas login` uses an Expo account instead. Once valid credentials are stored in EAS, authorized Expo collaborators can reuse them for later builds.

An individual membership uses the person's legal name as the App Store seller. If Cake City must appear as the seller, arrange an organization membership with Apple before a public release. This does not prevent TestFlight testing under the individual membership.

The GitHub push supplies source code and the hosting template. It does not create the sandbox service, supply merchant credentials, activate Apple membership or upload an iOS build. Complete sections 2 and 3 once before building; after the sandbox check passes, the remaining steps are Apple signing, building, uploading and inviting testers.

## Preparation check: 23 December 2026

- The release source is on GitHub branch `testflight/0.3.5-20261223`.
- TypeScript validation, the three focused beta configuration tests and 44 focused backend tests passed locally.
- Expo authentication succeeded for the existing project owner.
- The hosted preflight stopped with: `Set EXPO_PUBLIC_API_URL as plain text in the Expo project's preview environment. See docs/TESTFLIGHT.md.` It could not read exactly one API setting in the required format. Set or correct that variable using section 3, then rerun the check. Sandbox deployment, checkout readiness and policy content were not verified by this failed check.
- No signed iOS build, Apple submission or TestFlight installation was performed during this preparation.
- Unused local UI experiments, retired WooCommerce integration files, marketing downloads and old binaries remain outside this release. No active app dependency was identified in those files.

## 1. Get the computer ready

1. Free several GB on the Windows drive for temporary files. During preparation this machine had under 200 MB available. Keep the repository, its dependencies and credentials intact.
2. Open a fresh PowerShell window. Run these commands from the project folder.

```powershell
Set-Location -LiteralPath 'C:\Users\Web Design\OneDrive\Desktop\CakeCity-Mobile-App'
git status -sb
git log -1 --oneline
eas.cmd whoami
eas.cmd project:info
```

3. Confirm the project and release commit. The Expo owner is `marcos_noel23`. If logged out, run `eas.cmd login` with the Expo account that has access. Keep the existing project link. If offered a new project, cancel and check your account and folder.
4. Confirm the same release commit is on the GitHub branch used for beta hosting. The local EAS build command uploads files from this working tree. Render reads GitHub. When ready to publish this separate branch, run the commands below and compare the two commit hashes. Leave the live service on its existing branch.

```powershell
git push -u origin testflight/0.3.5-20261223
git rev-parse HEAD
git ls-remote origin refs/heads/testflight/0.3.5-20261223
```

5. Check available iOS build credits in [Expo](https://expo.dev/accounts/marcos_noel23/projects/cakecitymobiledev/builds). Check and build are separate steps. The check uses no build slot.

## 2. Prepare the private pilot on free Render

Skip provisioning if the team already has a dedicated sandbox with this backend and fresh test data. Check its public HTTPS address and proceed to section 3.

1. In [Render](https://dashboard.render.com) check the free allowances. A workspace can have one free Postgres and one free Key Value instance. Web services share the monthly free hours. Leave existing live stores alone. If capacity is taken, use separate approved beta stores or stop before accepting a charge.
2. Create a new **Postgres** database and **Key Value** instance for this pilot. Use Free in the same region as the new web service. Keep the internal connection strings private. A free Postgres database expires after 30 days. Schedule a replacement or end the pilot before expiry. Free Key Value can lose its rate-limit state on restart.
3. In **New → Blueprint**, connect `MnD-Software/CC-MOBILE`, select the branch containing the release and set **Blueprint Path** to `backend/render-beta.yaml`. Check the plan is Free and that Render proposes a new service. The blueprint creates the web service only. Confirm the region matches the stores. If needed use **New → Web Service** with the identical root directory, commands, health path and variables from the file.
4. Supply only the new database connection string as `DATABASE_URL`, the new Key Value internal URL as `REDIS_URL`, and the two **sandbox** merchant values as `PESAPAL_CONSUMER_KEY` and `PESAPAL_CONSUMER_SECRET`. Keep these in Render. The blueprint generates a JWT secret. For manual creation, generate a unique random secret of at least 32 characters. Keep `ENVIRONMENT=production` for server safeguards, `BETA_SANDBOX_ONLY=true`, `PESAPAL_ENVIRONMENT=sandbox` and `HOSTED_TEST_CHECKOUT_ENABLED=false`. Keep Odoo, sales ingestion, push and live business services disconnected.
5. Review the cost estimate before applying. Wait for the deploy to go Live. The build imports the public catalogue only if empty. Check logs for media and page errors. The startup command runs database migrations. Use the actual Render HTTPS origin with no trailing path. Render supplies `RENDER_EXTERNAL_URL`. Check any custom `APP_PUBLIC_URL` or Pesapal callback override points to this same sandbox.
6. Open the new site's `/health` and `/ready/db`. Expect `beta_sandbox_only` to be true and `database` to be `ok`. A sleeping free service can take a minute to wake. Stop if the sandbox flag is missing or false.
7. For a fresh database, an authorized operator should create their own **beta-only** account. Open the beta site's `/docs`, expand **POST /v1/auth/mobile/register**, choose **Try it out** and supply only `email`, `password`, `first_name`, `last_name` and `phone` with country code. Delete the optional `code` field. Use a unique password and an address you control. Execute once and confirm **201**. Close the page without sharing the session response. If the address already exists, stop and verify ownership before any role grant.
8. Free services have no interactive shell. On this new sandbox service only, set a temporary Render variable `BETA_OPERATOR_EMAIL` to that exact newly registered address. Temporarily change the **Start Command** to the following and deploy once.

```sh
python -m app.manage_staff --email "$BETA_OPERATOR_EMAIL" --role admin && python -m app.start
```

9. After the log confirms the role, immediately restore `python -m app.start`, remove the temporary variable and redeploy. Sign in again at the sandbox site's `/admin` with the beta account. Never grant a role to an unknown or pre-existing address based on an email match alone.
10. Under **App payments and HQ fulfilment**, confirm the approved pricing and tax settings, enable pickup with test instructions and enable app checkout. If distance delivery is enabled, configure the approved HQ pin and server Maps key and verify the fee before testing it. Make sure the `privacy-policy` page is published and accurate. Verify the team-approved privacy and support URLs before inviting outside testers. Never fulfil test orders in the real kitchen.

## 3. Connect the mobile build

1. In [the Expo project](https://expo.dev/accounts/marcos_noel23/projects/cakecitymobiledev) open **Environment variables**. Create or edit `EXPO_PUBLIC_API_URL` at project scope. Select only **preview**, visibility **Plain text**. Paste the beta HTTPS origin with no `/v1`, `/admin`, query or credentials. Save. Leave the production environment unchanged. Remove local purchase-test and review overrides from preview.
2. In the same PowerShell window, run the read-only check.

```powershell
node.exe scripts/testflight.cjs check
```

3. Continue only when it prints **TestFlight preflight passed**. The helper ignores local dotenv settings, reads the EAS preview URL and checks the public API, catalogue, registration schema, database, sandbox guard, policy page, fulfilment and Pesapal configuration. It cannot prove payment settlement or delivery of messages. If it fails, resolve each listed blocker and repeat the check. Do not use the production URL or the Android preview profile.

## 4. Have the CEO ready for Apple

1. The CEO opens [Apple Developer](https://developer.apple.com/account/) and confirms the paid Apple Developer Program membership is active, the correct team is selected and the trusted device for two-factor authentication is nearby. The Account Holder should review any pending agreements, including **Business** in [App Store Connect](https://appstoreconnect.apple.com/).
2. Check **Apps** for the existing Cake City record and verify its bundle ID. If there is no record, first check **Certificates, Identifiers & Profiles → Identifiers**. Register an explicit App ID for `ke.co.cakecity.mobile` if missing. If it belongs to another team, resolve ownership before proceeding. Avoid creating a duplicate.
3. In **Apps → + → New App**, choose iOS, Cake City if available, the approved primary language, the registered bundle ID and a unique internal SKU such as `CAKECITY-IOS-001`. Select the appropriate access and create. Record the numeric **Apple ID** under **General → App Information**. This number identifies the app. The CEO's Apple Account email is used for login.
4. The build includes the Live Activity extension `ke.co.cakecity.mobile.ExpoWidgetsTarget` and shared App Group `group.ke.co.cakecity.mobile`. If Apple reports entitlement problems, verify both identifiers on the same team and enable that App Group for both. The extension needs its own signing profile and shares the main app's store record.

## 5. Build once, then upload that exact build

1. With the CEO present and the build credit approved, run the following once. It repeats the check before starting `eas build --platform ios --profile beta`.

```powershell
node.exe scripts/testflight.cjs build
```

2. At the Apple login prompt the CEO enters their Apple Account credentials directly and completes two-factor authentication. Select the correct Apple team and provider. Accept EAS-managed credentials if authorized. Reuse valid signing credentials or generate missing distribution certificates and provisioning profiles for the app and widget. Stop before revoking any certificate or changing another app's signing setup. Keep remote push disabled for this pilot if asked about APNs.
3. Open the EAS build link. If the terminal closes, inspect the existing build first. Wait for **Finished**. Verify iOS, the Cake City project, profile **beta**, version and build number. Copy the build UUID from the details URL after `/builds/`.
4. Upload only that build. The command prompts for the UUID you copied.

```powershell
$buildId = [guid]::Parse((Read-Host 'Paste the finished iOS beta build UUID').Trim()).ToString()
eas.cmd submit --platform ios --profile beta --id $buildId
```

5. Confirm the correct app and Apple team. The CEO handles any Apple authentication. If EAS requests an App Store Connect API key, select an authorized key or have the Account Holder authorize setup. Enter the numeric Apple ID only if asked for the app ID. Never put a private key in the repository. Wait for upload success, then wait for Apple processing in **Apps → Cake City → TestFlight**. Resolve any compliance prompt accurately. If the upload failed, retry submission of the same valid build after correcting the issue. Rebuild only when a binary change or new build number is needed.

## 6. Get the app onto the iPhone

1. Under **TestFlight → Internal Testing**, add an internal group such as **Cake City Team**. Choose **Add Builds**, select the processed build and provide **What to Test**. Add the CEO and eligible App Store Connect users who have access to the app. Each tester uses their own Apple Account.
2. On each iPhone install [TestFlight](https://apps.apple.com/app/testflight/id899247664), open the invitation, accept it and tap **Install → Open**. Close Expo Go and stop the development server if desired. A signed build runs independently.
3. Use a dedicated beta customer account. Test international phone registration, login, logout, search, product images, DIY cutting and saved designs, Club card flip, milestones, cart, dates, two consecutive orders, sandbox checkout and receipts. Check a small iPhone and an iPad as well as the main phone. Check foreground and cold starts after Render sleeps. Keep real cards, real dispatch and customer records out of the pilot.
4. Test a reset email only after a verified sender is enabled. Native push, rider/Odoo services, external wallet integration and real settlement are outside this pilot. Record any issue with device, iOS version, build number and steps, omitting login details.
5. For people without App Store Connect access, create an **External Testing** group after the internal pilot, add the build, provide working beta review credentials and submit for TestFlight review as requested. Do not grant staff privileges merely to install the app. Public App Store release is a separate decision.

## Official references

[Expo signing roles](https://docs.expo.dev/app-signing/apple-developer-program-roles-and-permissions/) · [Expo iOS submission](https://docs.expo.dev/submit/ios/) · [Apple app records](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) · [Internal testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) · [External testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/) · [Render Free](https://render.com/docs/free)
