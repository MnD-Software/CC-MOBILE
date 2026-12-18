// Read-only preflight. Run before authorizing a TestFlight cloud build.
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
process.env.CAKECITY_BUILD_PROFILE = "beta";
require("./check-release.cjs");
const result = spawnSync(
  process.env.CAKECITY_PREFLIGHT_PYTHON || "python",
  [
    path.join(root, "backend", "verify_deployment.py"),
    process.env.EXPO_PUBLIC_API_URL.trim(),
    "--payment-environment",
    "sandbox",
    "--require-checkout",
  ],
  { cwd: root, stdio: "inherit", windowsHide: true },
);
if (result.error) {
  process.stderr.write(
    "Could not start the read-only Python backend check. Set CAKECITY_PREFLIGHT_PYTHON to your Python executable.\n",
  );
}
process.exitCode = result.status ?? 1;
