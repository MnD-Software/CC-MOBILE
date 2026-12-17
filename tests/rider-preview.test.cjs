const { test } = require("node:test");
const assert = require("node:assert/strict");
const { allowed, createProxy } = require("../scripts/rider-preview.cjs");

test("rider preview accepts only login, logout and documented read endpoints", () => {
  for (const path of ["/me", "/trips", "/trips/412", "/earnings"])
    assert.equal(allowed("GET", path), true);
  for (const path of ["/login", "/logout"])
    assert.equal(allowed("POST", path), true);
  for (const path of [
    "/trips/412/start",
    "/trips/412/accept",
    "/trips/412/finish",
    "/trips/412/locations",
    "/stops/9031/deliver",
    "/stops/9031/fail",
    "/stops/9031/claim",
    "/trips/412/ask",
  ])
    assert.equal(allowed("POST", path), false);
});

test("local proxy rejects other origins and trip mutations before reaching Odoo", async () => {
  const server = createProxy();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(
      (
        await fetch(base + "/me", {
          headers: { Origin: "https://untrusted.invalid" },
        })
      ).status,
      403,
    );
    const blocked = await fetch(base + "/trips/412/start", {
      method: "POST",
      headers: { Origin: "http://localhost:8090" },
      body: "{}",
    });
    assert.equal(blocked.status, 403);
    assert.match((await blocked.json()).error, /viewing only/);
    const preflight = await fetch(base + "/login", {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:8090" },
    });
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "http://localhost:8090",
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
