const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  http = require("node:http");
const {
  claimPreview,
  existingPreview,
} = require("../scripts/preview-instance.cjs");

test("one preview owner per port; release permits the next launcher", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cakecity-preview-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const first = claimPreview(dir, 8084);
  assert.equal(first.acquired, true);
  assert.equal(claimPreview(dir, 8084).acquired, false);
  const other = claimPreview(dir, 8085);
  assert.equal(other.acquired, true);
  other.release();
  first.release();
  const next = claimPreview(dir, 8084);
  assert.equal(next.acquired, true);
  next.release();
});
test("an incomplete lock is not deleted while another launcher may be writing", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cakecity-preview-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "expo-go-8084.lock"), "");
  assert.equal(claimPreview(dir, 8084).acquired, false);
});
async function server(t, handler) {
  const s = http.createServer(handler);
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  t.after(
    () =>
      new Promise((r) => {
        s.close(r);
        s.closeAllConnections();
      }),
  );
  return s.address().port;
}
test("an existing CakeCity preview returns its actual manifest link", async (t) => {
  const port = await server(t, (req, res) => {
    if (req.url === "/status") res.end("packager-status:running");
    else {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          extra: {
            expoClient: {
              slug: "cakecitymobiledev",
              hostUri: "current_user.exp.direct",
            },
          },
        }),
      );
    }
  });
  assert.equal(
    await existingPreview(port),
    "exp://current_user.exp.direct?__expo_disable_fab=1&__expo_disable_auto_launch=1",
  );
});
test("a foreign service or project never gets reused as CakeCity", async (t) => {
  const service = await server(t, (_, res) => res.end("other service"));
  await assert.rejects(existingPreview(service), /another service/);
  const project = await server(t, (req, res) =>
    res.end(
      req.url === "/status"
        ? "packager-status:running"
        : JSON.stringify({
            extra: {
              expoClient: { slug: "other", hostUri: "other.on.expo.app" },
            },
          }),
    ),
  );
  await assert.rejects(existingPreview(project), /another project/);
});
test("a closed port permits a new preview to start", async () => {
  const s = http.createServer();
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const port = s.address().port;
  await new Promise((r) => s.close(r));
  assert.equal(await existingPreview(port), null);
});
