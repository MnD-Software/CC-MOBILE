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
