// Windows and macOS. The default action only reads EAS and the public API.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { stripVTControlCharacters } = require("node:util");
const root = path.resolve(__dirname, "..");

function previewOrigin(output) {
  const lines = stripVTControlCharacters(output).split(/\r?\n/);
  const values = lines.filter((line) =>
    line.startsWith("EXPO_PUBLIC_API_URL="),
  );
  if (values.length !== 1) {
    throw new Error(
      "Set EXPO_PUBLIC_API_URL as plain text in the Expo project's preview environment. See docs/TESTFLIGHT.md.",
    );
  }
  const origin = values[0].slice("EXPO_PUBLIC_API_URL=".length).trim();
  const problems = require("./release-config.cjs").releaseProblems(
    { EXPO_PUBLIC_API_URL: origin },
    "beta",
    require("../app.json").expo.extra.eas.projectId,
  );
  if (problems.length) throw new Error(problems.join("\n"));
  return new URL(origin).origin;
}

function run(action = "check") {
  if (!["check", "build"].includes(action))
    throw new Error("Use node scripts/testflight.cjs check or build.");
  const env = { ...process.env, EXPO_NO_DOTENV: "1" };
  delete env.EXPO_PUBLIC_API_URL;
  delete env.CAKECITY_BUILD_PROFILE;
  delete env.EAS_BUILD_PROFILE;
  // Only constant commands are passed to the Windows shell. The URL stays in env.
  const windows = process.platform === "win32";
  const eas = (args, capture = false) =>
    spawnSync(
      windows ? "cmd.exe" : "eas",
      windows ? ["/d", "/c", "eas.cmd", ...args] : args,
      {
        cwd: root,
        env,
        encoding: "utf8",
        stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
      },
    );
  const preview = eas(["env:list", "preview", "--format", "short"], true);
  if (preview.status !== 0)
    throw new Error(
      "Check eas whoami and access to the Cake City Expo project.",
    );
  env.EXPO_PUBLIC_API_URL = previewOrigin(preview.stdout);
  env.CAKECITY_BUILD_PROFILE = "beta";
  const python = path.join(
    root,
    ".venv",
    process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
  );
  if (!env.CAKECITY_PREFLIGHT_PYTHON && fs.existsSync(python))
    env.CAKECITY_PREFLIGHT_PYTHON = python;
  console.log("Checking the preview API at", env.EXPO_PUBLIC_API_URL);
  const check = spawnSync(process.execPath, ["scripts/check-beta.cjs"], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  if (check.status !== 0)
    throw new Error("Resolve the beta checks above. No build was requested.");
  if (action === "check") {
    console.log("TestFlight preflight passed. No build was requested.");
    return;
  }
  const build = eas(["build", "--platform", "ios", "--profile", "beta"]);
  if (build.status !== 0)
    throw new Error("Check the EAS build dashboard before retrying.");
}

module.exports = { previewOrigin };
if (require.main === module) {
  try {
    run(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
