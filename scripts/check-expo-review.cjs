// Run with node scripts/check-expo-review.cjs [--watch] during a phone review.
// This deliberately has no hosted target, tokens or access to customer data.
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

async function check() {
  const link = new URL(
    fs
      .readFileSync(
        path.join(
          __dirname,
          "../artifacts/local-preview/EXPO-GO-REVIEW-URL.txt",
        ),
        "utf8",
      )
      .trim(),
  );
  if (link.protocol !== "exp:" || !link.port)
    throw Error("Expected the LAN preview QR");
  const local = "http://127.0.0.1";
  const api = local + ":" + link.port + "/__cakecity-review";
  const options = () => ({
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  const status = await fetch(local + ":8010/local-preview/status", options());
  const flags = await status.json();
  if (!flags.local_preview || flags.live_integrations !== false)
    throw Error("Local review isolation could not be verified");
  for (const endpoint of ["/health", "/ready/db"]) {
    const start = Date.now();
    const response = await fetch(api + endpoint, options());
    await response.text();
    console.log(
      new Date().toISOString(),
      endpoint,
      response.status,
      Date.now() - start,
      "ms",
    );
    if (!response.ok) throw Error("Check failed for " + endpoint);
  }
}

async function main() {
  const watch = process.argv.includes("--watch");
  do {
    try {
      await check();
    } catch (error) {
      console.error(
        new Date().toISOString(),
        "Local review unavailable.",
        error.message,
      );
      if (!watch) process.exitCode = 1;
    }
    if (watch) await wait(30000);
  } while (watch);
}
void main();
