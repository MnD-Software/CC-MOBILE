require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  fitsPlan,
  cakeFacts,
  browseSnapshot,
} = require("../src/features/commerce/shopping-tools.ts");
const {
  checkoutPlan,
  syncPlanOwner,
  useCakePlan,
} = require("../src/features/commerce/cake-plan.ts");
const now = Date.parse("2026-12-23T10:00:00+03:00");
const product = {
  name: "Lotus Cake 1kg",
  id: 7,
  is_purchasable: true,
  is_in_stock: true,
  categories: [{ id: 229, name: "Signature Cakes", slug: "signature-cakes" }],
  prices: { price: "250000", currency_minor_unit: 2, currency_code: "KES" },
  attributes: [
    { name: "Flavour", terms: [{ name: "Biscoff" }] },
    { name: "Servings", terms: [{ name: "12–15" }] },
  ],
};
const plan = {
  mode: "delivery",
  time: new Date(now + 3600000).toISOString(),
  guests: 15,
  slot: "",
};
test("shopping plans respect custom lead time and all known availability signals", () => {
  assert.equal(fitsPlan(product, plan, now), true);
  for (const other of [
    { is_in_stock: false },
    { is_purchasable: false },
    { payment_test: true },
  ])
    assert.equal(fitsPlan({ ...product, ...other }, plan, now), false);
  for (const cat of [
    { id: 123 },
    { name: "Customised Cakes" },
    { slug: "inspiration-cakes" },
    { slug: "diy-cakes" },
  ]) {
    const custom = { ...product, categories: [cat] };
    assert.equal(fitsPlan(custom, plan, now), false);
    assert.equal(
      fitsPlan(
        custom,
        { ...plan, time: new Date(now + 86400000).toISOString() },
        now,
      ),
      true,
    );
  }
  assert.equal(fitsPlan(product, { ...plan, time: "invalid" }, now), false);
});
test("guest counts never use weight as a serving estimate", () => {
  assert.equal(fitsPlan(product, { ...plan, guests: 16 }, now), false);
  assert.equal(fitsPlan({ ...product, attributes: [] }, plan, now), false);
  assert.equal(
    fitsPlan({ ...product, attributes: [] }, { ...plan, guests: 0 }, now),
    true,
  );
  assert.deepEqual(cakeFacts(product), {
    flavour: "Biscoff",
    sizes: "1kg",
    serves: "12–15",
    prep: "Check time",
  });
});
test("offline browse honours department, price and sort without changing cache order", () => {
  const premium = {
    ...product,
    id: 9,
    prices: { ...product.prices, price: "320000" },
  };
  const accessory = {
    ...product,
    id: 2,
    categories: [{ id: 109, name: "Party accessories" }],
  };
  const data = [product, premium, accessory];
  assert.deepEqual(
    browseSnapshot(data, { sort: "price-desc", excludeAccessories: true }).map(
      (p) => p.id,
    ),
    [9, 7],
  );
  assert.deepEqual(
    browseSnapshot(data, { maximumKes: 3000, categories: [229] }).map(
      (p) => p.id,
    ),
    [7],
  );
  assert.deepEqual(
    data.map((p) => p.id),
    [7, 9, 2],
  );
});
test("only a current plan for this account reaches checkout", () => {
  const future = {
    ...plan,
    time: new Date(Date.now() + 86400000).toISOString(),
    slot: "window",
  };
  useCakePlan.setState({ owner: "buyer", plan: future });
  assert.equal(checkoutPlan("buyer"), future);
  assert.equal(checkoutPlan("other"), undefined);
  useCakePlan.setState({
    plan: { ...future, time: new Date(Date.now() - 60000).toISOString() },
  });
  assert.equal(checkoutPlan("buyer"), undefined);
});

test("a guest date follows sign-in once, with no leakage on account switch or logout", () => {
  const future = {
    ...plan,
    time: new Date(Date.now() + 3600000).toISOString(),
  };
  useCakePlan.setState({ owner: undefined, plan: future });
  assert.equal(checkoutPlan("buyer"), future);
  syncPlanOwner("buyer");
  assert.equal(checkoutPlan("buyer"), future);
  assert.equal(checkoutPlan("other"), undefined);
  syncPlanOwner(undefined);
  assert.equal(checkoutPlan("other"), undefined);
  useCakePlan.setState({
    owner: undefined,
    plan: { ...future, slot: "private" },
  });
  syncPlanOwner("other");
  assert.equal(checkoutPlan("other"), undefined);
});

test("Compare and Need it by use the same explicit size and serving pairs", () => {
  const { cakeSizes } = require("../src/features/celebrations/planning.ts");
  const cake = {
    ...product,
    name: "Chocolate Orange",
    attributes: [
      {
        name: "Size",
        terms: [
          "1.5kg (serves 15)",
          "10kg (serves 100)",
          "1kg (serves 10)",
          "20kg-serves-200",
        ].map((name) => ({ name })),
      },
    ],
  };
  assert.deepEqual(
    cakeSizes(cake).map((r) => r.kg),
    [1, 1.5, 10, 20],
  );
  assert.equal(cakeFacts(cake).sizes, "1–20 kg");
  assert.equal(cakeFacts(cake).serves, "10–200");
  assert.equal(fitsPlan(cake, { ...plan, guests: 200 }, now), true);
  assert.equal(fitsPlan(cake, { ...plan, guests: 201 }, now), false);
  assert.equal(
    fitsPlan(
      { ...cake, attributes: [{ name: "Size", terms: [{ name: "20kg" }] }] },
      plan,
      now,
    ),
    false,
  );
});

test("variant serving slugs qualify even if the weight term omits the count", () => {
  const cake = {
    ...product,
    attributes: [
      { name: "Weight", terms: [{ name: "2kg", slug: "2kg-serves-20" }] },
    ],
    variations: [{ attributes: [{ name: "Weight", value: "2kg-serves-20" }] }],
  };
  assert.equal(fitsPlan(cake, plan, now), true);
  assert.equal(cakeFacts(cake).serves, "20");
  assert.equal(cakeFacts(cake).sizes, "2kg");
});

test("weight comparison aligns grams with kilograms without inventing serving counts", () => {
  const {
    compareWeights,
  } = require("../src/features/commerce/shopping-tools.ts");
  const make = (...names) => ({
    ...product,
    attributes: [{ name: "Weight", terms: names.map((name) => ({ name })) }],
  });
  const table = compareWeights([
    make("500g (serves 5)", "1kg (serves 10)"),
    make("0.5kg (serves 6)", "2kg"),
  ]);
  assert.deepEqual(
    table.map((r) => r.label),
    ["500 g", "1 kg", "2 kg"],
  );
  assert.deepEqual(table[0].columns, ["5", "6"]);
  assert.deepEqual(table[1].columns, ["10", "Not listed"]);
  assert.deepEqual(table[2].columns, ["Not listed", "Check servings"]);
});
