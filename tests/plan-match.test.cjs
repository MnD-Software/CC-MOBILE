require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  rankedMatches,
  suggestedExtras,
  sizeIds,
  guestCost,
} = require("../src/features/commerce/plan-match.ts");
const now = Date.parse("2026-12-26T10:00:00+03:00");
const plan = {
  guests: 15,
  occasion: "Birthday",
  preference: "vanilla",
  mode: "pickup",
  slot: "",
  time: new Date(now + 26 * 3600000).toISOString(),
  budgetKes: 3200,
};
const product = {
  id: 1,
  slug: "vanilla",
  name: "Vanilla",
  images: [{ src: "/local" }],
  categories: [],
  is_purchasable: true,
  is_in_stock: true,
  prices: { price: "300000", currency_code: "KES", currency_minor_unit: 2 },
  attributes: [
    {
      name: "Cake Size",
      terms: [{ name: "1.5kg (serves 15)", slug: "1-5kg-serves-15" }],
    },
  ],
  variations: [
    { id: 15, attributes: [{ name: "Cake Size", value: "1-5kg-serves-15" }] },
  ],
};
test("celebration picks favour requested flavour and honour eligibility and budget", () => {
  const other = { ...product, id: 2, name: "Caramel", slug: "caramel" };
  const rows = [
    other,
    { ...product, id: 3, is_in_stock: false },
    { ...product, id: 4, prices: { ...product.prices, price: "340000" } },
    product,
  ];
  assert.deepEqual(
    rankedMatches(rows, plan, now).map((p) => p.id),
    [1, 2],
  );
  assert.deepEqual(rankedMatches(rows, { ...plan, guests: 16 }, now), []);
  assert.deepEqual(
    rankedMatches(
      rows,
      { ...plan, time: new Date(now - 1000).toISOString() },
      now,
    ),
    [],
  );
});
test("comparison uses the price belonging to the exact serving size", () => {
  assert.deepEqual(sizeIds(product, 1.5), [15]);
  assert.deepEqual(sizeIds(product, 5), []);
  assert.equal(guestCost(product, 1.5, new Map([[15, 3900]])), 260);
  assert.equal(guestCost(product, 1.5, new Map([[18, 100]])), null);
  assert.equal(guestCost(product, 2, new Map([[15, 3900]])), null);
});
test("no unverified photo fallback and no suggestion over the remaining budget", () => {
  assert.deepEqual(
    suggestedExtras([product, { ...product, id: 2, images: [] }], 3000),
    [product],
  );
  assert.deepEqual(suggestedExtras([product], 2999), []);
});

test("a low base price cannot qualify an unaffordable serving size", () => {
  assert.deepEqual(rankedMatches([product], plan, now, { 15: 3600 }), []);
  assert.deepEqual(rankedMatches([product], plan, now, { 15: 3150 }), [
    product,
  ]);
  assert.deepEqual(rankedMatches([product], plan, now, {}), []);
});

test("an eggless plan prices the matching size and recipe together", () => {
  const eggless = {
    ...product,
    variations: [
      ...product.variations,
      {
        id: 16,
        attributes: [
          ...product.variations[0].attributes,
          { name: "Recipe", value: "eggless" },
        ],
      },
    ],
  };
  const choice = { ...plan, eggless: true };
  assert.deepEqual(
    rankedMatches([product, eggless], choice, now, { 15: 1000, 16: 3300 }),
    [],
  );
  assert.deepEqual(
    rankedMatches([product, eggless], choice, now, { 15: 1000, 16: 3100 }),
    [eggless],
  );
  assert.deepEqual(
    rankedMatches([product, eggless], { ...choice, guests: 0 }, now, {
      15: 1000,
    }),
    [],
  );
});
