require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { appendBagBundle } = require("../src/features/commerce/bag-bundle.ts");
const { lineKey } = require("../src/features/commerce/contracts.ts");
const line = (slug, quantity = 1) => ({
  slug,
  key: lineKey(slug, { size: "1kg", message: "", add_ons: [] }),
  name: slug,
  image: null,
  quantity,
  price: 100,
  selection: { size: "1kg", message: "", add_ons: [] },
});
test("parent cake and accessories add together without mutating the previous bag", () => {
  const old = [line("cake", 2)];
  const result = appendBagBundle(old, [line("cake"), line("candles")]);
  assert.equal(result[0].quantity, 3);
  assert.equal(result[1].slug, "candles");
  assert.equal(old[0].quantity, 2);
});
test("large studio designs retain the build sheet and their separately priced extras", () => {
  const cake = line("studio");
  const extras = Array.from({ length: 35 }, (_, i) => ({
    ...line("hat-" + i),
    product_id: i + 10,
    diy_extra: true,
    selection: { size: "Item", message: "", add_ons: [] },
  }));
  cake.selection.design_colour = "#FAABCC";
  cake.selection.design_spec = {
    shape: "round",
    icing: "soft",
    border: "clean",
    tiers: [{ colour: "#FAABCC" }],
    accent: "#FFFFFF",
    topper_text: "",
    number: "",
    extras: extras.map((row) => row.product_id),
  };
  const bag = appendBagBundle([], [cake, ...extras]);
  assert.equal(bag.length, 36);
  assert.equal(bag[0].selection.design_spec.extras.length, 35);
  assert.equal(bag.filter((row) => row.diy_extra).length, 35);
  assert.equal(appendBagBundle(bag, [line("another-cake")]).length, 37);
});
test("bag limits reject the entire bundle instead of dropping an extra", () => {
  const full = Array.from({ length: 29 }, (_, i) => line("cake-" + i));
  assert.equal(appendBagBundle(full, [line("parent"), line("extra")]), null);
  assert.equal(full.length, 29);
  assert.equal(
    appendBagBundle([line("parent", 20)], [line("parent"), line("extra")]),
    null,
  );
  assert.equal(
    appendBagBundle([], [line("parent"), { ...line("extra"), price: -1 }]),
    null,
  );
});
