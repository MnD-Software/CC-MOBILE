const fs = require("node:fs");
const path = require("node:path");
const profile =
  process.env.CAKECITY_BUILD_PROFILE ||
  process.env.EAS_BUILD_PROFILE ||
  "production";
const app = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "app.json"), "utf8"),
).expo;
const problems = [];
const manifest = require("../package.json");
if (app.version !== manifest.version)
  problems.push("App and package versions must match before building.");
if (
  app.android.package !== "ke.co.cakecity.mobile" ||
  app.ios.bundleIdentifier !== "ke.co.cakecity.mobile"
)
  problems.push("Unexpected application identity.");
if (app.runtimeVersion?.policy !== "appVersion")
  problems.push(
    "Runtime version must be appVersion so native changes cannot be served to an older APK.",
  );
problems.push(
  ...require("./release-config.cjs").releaseProblems(
    process.env,
    profile,
    app.extra?.eas?.projectId,
  ),
);
const [major, minor] = process.versions.node.split(".").map(Number);
if (
  !(
    (major === 22 && minor >= 13) ||
    (major === 24 && minor >= 3) ||
    major === 26 ||
    major >= 27
  )
)
  problems.push("Expo SDK 58 requires Node.js 22.13+, 24.3+, 26 or newer.");
if (problems.length) {
  process.stderr.write(problems.join("\n") + "\n");
  process.exit(1);
}
process.stdout.write(`Release configuration checks passed (${profile}).\n`);
if (!process.env.EXPO_PUBLIC_API_URL)
  process.stdout.write(
    "Account and checkout services are not configured in this test build.\n",
  );
