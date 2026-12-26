require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const {
  storeProductSchema,
  isAppProductVisible,
} = require("../src/features/commerce/contracts.ts");

test("offline catalogue expires in memory as well as on disk, including future timestamps", async () => {
  let now = 1000000;
  let saved = null;
  const product = storeProductSchema.parse({
    id: 1,
    name: "Cake",
    slug: "cake",
    is_in_stock: true,
    prices: {
      price: "100000",
      regular_price: "100000",
      currency_code: "KES",
      currency_minor_unit: 2,
    },
  });
  const source = ts.transpileModule(
    fs.readFileSync("src/features/commerce/catalogue-cache.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const context = {
    exports: {},
    Date: { now: () => now },
    require(name) {
      if (name === "@/config/env") return { env: { reviewCheckout: false } };
      if (name === "@react-native-async-storage/async-storage")
        return {
          getItem: async () => saved,
          setItem: async (_key, value) => {
            saved = value;
          },
          removeItem: async () => {
            saved = null;
          },
        };
      if (name === "zod") return require("zod");
      if (name === "./contracts")
        return { storeProductSchema, isAppProductVisible };
      if (name === "@/observability/commerce-events")
        return { recordPerformanceMetric() {} };
      throw new Error(name);
    },
  };
  vm.runInNewContext(source, context);
  const cache = context.exports;
  cache.rememberLiveCatalogueProducts([product]);
  const purge = cache.clearCatalogueCache();
  assert.equal(cache.clearCatalogueCache(), purge);
  await purge;
  assert.equal(saved, null);
  assert.equal(
    await cache.cachedLiveCatalogueProducts({ page: 1, perPage: 24 }),
    null,
  );
  cache.rememberLiveCatalogueProducts([
    product,
    { ...product, id: 36035, slug: "christmas-themed-log-cake" },
  ]);
  const query = { page: 1, perPage: 24 };
  assert.equal((await cache.cachedLiveCatalogueProducts(query)).length, 1);
  cache.rememberLiveCatalogueProducts([
    { ...product, id: 2000000001, slug: "woo-preview-1" },
  ]);
  const preview = await cache.cachedLiveCatalogueProducts(query);
  assert.equal(preview.length, 1);
  assert.equal(preview[0].slug, "woo-preview-1");
  cache.rememberLiveCatalogueProducts([product]);
  const restored = await cache.cachedLiveCatalogueProducts(query);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].slug, "cake");
  now += 86400000;
  assert.equal(await cache.cachedLiveCatalogueProducts(query), null);
  assert.equal(saved, null);
  saved = JSON.stringify({ savedAt: now + 1000, products: [product] });
  assert.equal(await cache.cachedLiveCatalogueProducts(query), null);
});

test("normal celebration products remain visible while test entries stay hidden", () => {
  const cake = { id: 88, slug: "celebration", name: "Celebration Cake" };
  assert.equal(isAppProductVisible(cake), true);
  for (const change of [
    { payment_test: true },
    { name: " Test Celebration Cake " },
    { slug: "test-celebration-cake" },
  ])
    assert.equal(isAppProductVisible({ ...cake, ...change }), false);
});
