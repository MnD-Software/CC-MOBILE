require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { QueryClient } = require("@tanstack/react-query");
const {
  clearTemporaryData,
  releaseBrowseQueries,
} = require("../src/features/account/cache-cleanup.ts");
test("clearing cache drops only disposable public photos and product lookups", async () => {
  const client = new QueryClient();
  const remove = [
    ["catalogue", "home", "offline-preview"],
    ["recent-previews", "customer"],
    ["product", "cake"],
    ["product-variations", 99],
    ["catalogue", "shop-browse"],
  ];
  const keep = [
    ["bag"],
    ["app-orders", "customer"],
    ["studio", "draft"],
    ["checkout", "recovery"],
    ["customer", "session"],
  ];
  for (const key of [...keep, ...remove]) client.setQueryData(key, ["saved"]);
  await releaseBrowseQueries(client);
  for (const key of remove) assert.equal(client.getQueryData(key), undefined);
  for (const key of keep) assert.deepEqual(client.getQueryData(key), ["saved"]);
  client.clear();
});
test("cache clearing still tries every store and reports failed native calls", async () => {
  const ran = [];
  const errors = await clearTemporaryData({
    memory: () => {
      ran.push("memory");
      return false;
    },
    previews: async () => {
      ran.push("previews");
      throw new Error("storage");
    },
    disk: async () => {
      ran.push("disk");
      return true;
    },
    offline: () => {
      ran.push("offline");
    },
  });
  assert.deepEqual(ran, ["memory", "previews", "disk", "offline"]);
  assert.deepEqual(errors, ["memory", "previews"]);
  assert.deepEqual(await clearTemporaryData({ disk: async () => true }), []);
});
