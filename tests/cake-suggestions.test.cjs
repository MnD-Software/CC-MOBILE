require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  closestCakes,
  matchesSearchIntent,
} = require("../src/features/commerce/cake-suggestions.ts");
const {
  suggestedSearchTerm,
} = require("../src/features/commerce/search-intelligence.ts");
const cake = (name, extra = {}) => ({
  id: 12,
  slug: name.toLowerCase(),
  name,
  categories: [],
  attributes: [],
  is_in_stock: true,
  is_purchasable: true,
  images: [{ src: "cake.jpg" }],
  ...extra,
});
const cakes = [
  cake("Mocha", {
    keywords: ["coffee"],
    attributes: [{ terms: [{ name: "Espresso" }] }],
  }),
  cake("Black Forest", { tags: [{ name: "Birthday" }, "Baby Shower"] }),
  cake("Simple Strawberry", { categories: [{ name: "Graduation Cakes" }] }),
];
test("pack searches match the department even when the product title omits cupcakes", () => {
  const frosted = cake("Assorted – 4 per Pack (Frosted)", {
    categories: [{ id: 110, name: "Cupcakes" }],
  });
  const ginger = cake("Ginger Cookies", {
    categories: [{ id: 111, name: "Cookies" }],
  });
  const bento = cake("Bento cake with cupcakes", {
    categories: [{ id: 229, name: "Signature" }],
  });
  assert.equal(suggestedSearchTerm("frosted cup cakes"), "frosted cupcakes");
  assert.equal(suggestedSearchTerm("ginger biscuits"), "ginger cookies");
  assert.equal(matchesSearchIntent(frosted, "cup-cakes"), true);
  assert.equal(matchesSearchIntent(bento, "cupcakes"), false);
  assert.equal(matchesSearchIntent(bento, "bento cake with cupcakes"), true);
  assert.equal(
    matchesSearchIntent(cake("Cookies and Cream Cake"), "cookies"),
    false,
  );
  assert.equal(
    matchesSearchIntent(cake("Cookies and Cream Cake"), "cookies and cream"),
    true,
  );
  const choices = [...cakes, ginger, frosted];
  assert.deepEqual(closestCakes(choices, "biscuits").items, [ginger]);
  assert.deepEqual(closestCakes(choices, "cup cakes").items, [frosted]);
});
test("occasion aliases, catalogue metadata and similar spellings rank genuine cakes", () => {
  for (const [query, name] of [
    ["bday", "Black Forest"],
    ["babyshower", "Black Forest"],
    ["birthdy", "Black Forest"],
    ["strabery", "Simple Strawberry"],
    ["grad", "Simple Strawberry"],
    ["espresso", "Mocha"],
    ["coffee", "Mocha"],
  ]) {
    const result = closestCakes(cakes, query);
    assert.equal(result.related, true, query);
    assert.equal(result.items[0].name, name, query);
  }
  assert.equal(suggestedSearchTerm("constructor"), null);
});
test("unrelated queries offer real alternatives without claiming a match", () => {
  const excluded = [
    cake("No image", { images: [] }),
    cake("Birthday Candle"),
    cake("Test Celebration Cake"),
    cake("Unavailable", { is_in_stock: false }),
    cake("Test", { payment_test: true }),
  ];
  const result = closestCakes([...excluded, ...cakes], "zzqqxx");
  assert.equal(result.related, false);
  assert.deepEqual(result.items, cakes);
  assert.equal(matchesSearchIntent(excluded[1], "birthday"), false);
  assert.equal(matchesSearchIntent(excluded[1], "birthday candle"), true);
  assert.equal(matchesSearchIntent(excluded[0], "birthday"), false);
});
