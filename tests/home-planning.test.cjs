const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const {
  isNairobiToday,
  validRequestTime,
} = require("../src/features/commerce/preparation.ts");

test("Today uses Nairobi midnight even for customers outside Kenya", () => {
  const now = Date.parse("2026-12-25T20:45Z");
  assert.equal(isNairobiToday("2026-12-25T20:59:59Z", now), true);
  assert.equal(isNairobiToday("2026-12-25T21:00:00Z", now), false);
  assert.equal(isNairobiToday("2026-12-25T00:00:00+03:00", now), true);
  assert.equal(isNairobiToday("", now), false);
  assert.equal(validRequestTime("2026-12-25T20:59Z", true, now), false);
});

test("local Expo media stays on the phone's Metro host without downgrading tunnels", async (t) => {
  const http = require("node:http");
  const { Readable } = require("node:stream");
  const { reviewApiProxy } = require("../scripts/review-api-proxy.cjs");
  const original = "http://127.0.0.1:8010/v1/app-media/cake";
  t.mock.method(http, "request", (target, callback) => {
    assert.equal(target.hostname, "127.0.0.1");
    assert.equal(target.port, 8010);
    const response = Readable.from([
      Buffer.from(JSON.stringify({ src: original })),
    ]);
    response.headers = { "content-type": "application/json" };
    response.statusCode = 200;
    callback(response);
    return new (require("node:stream").PassThrough)();
  });
  for (const [host, scheme] of [
    ["192.168.0.106:8091", "http"],
    ["172.17.0.11:8084", "http"],
    ["10.0.0.2:8084", "http"],
    ["preview.exp.direct", "https"],
    ["192.168.1.2.example.org", "https"],
  ]) {
    const req = Readable.from([]);
    req.method = "GET";
    req.url = "/__cakecity-review/v1/catalogue/products";
    req.headers = { host };
    const output = await new Promise((resolve, reject) => {
      reviewApiProxy(() => assert.fail("proxy bypass"))(req, {
        writeHead: (status) => assert.equal(status, 200),
        end: resolve,
        destroy: reject,
      });
    });
    assert.equal(
      JSON.parse(output).src,
      scheme + "://" + host + "/__cakecity-review/v1/app-media/cake",
    );
  }
});
