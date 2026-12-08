require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  numberCandleChoices,
  icedVariants,
} = require("../src/features/studio/studio-choices.ts");

test("the generic Number Candles SKU allows all ages, regardless of the sample photo", () => {
  const candle = {
    id: 34710,
    name: "Number Candles",
    image: "https://example.test/2.jpg",
    price_minor: 10000,
  };
  const choices = numberCandleChoices([candle]);
  for (const age of ["1", "11", "18", "21", "100", "999"]) {
    const products = [...age].map((digit) => choices.get(digit));
    assert.ok(products.every((item) => item === candle));
    assert.equal(
      products.reduce((sum, item) => sum + item.price_minor, 0),
      age.length * 10000,
    );
  }
});

test("a named digit SKU takes precedence and unrelated product photos cannot invent candle availability", () => {
  const one = { name: "Number Candle 1", image: null };
  const generic = { name: "Number Candles", image: null };
  assert.equal(numberCandleChoices([generic, one]).get("1"), one);
  assert.equal(numberCandleChoices([generic, one]).get("2"), generic);
  assert.equal(
    numberCandleChoices([
      { name: "Party Plates", image: "https://example.test/1.jpg" },
    ]).size,
    0,
  );
  assert.equal(numberCandleChoices([one]).has("2"), false);
});

test("painted DIY designs use the actual iced SKU and preserve its price and other attributes", () => {
  const plain = {
    id: 1,
    price_minor: 440000,
    attributes: [{ name: "Cream", value: "without-cream" }],
  };
  const iced = {
    id: 2,
    price_minor: 540000,
    attributes: [
      { name: "Cream", value: "with-cream" },
      { name: "Cake Size", value: "2kg" },
    ],
  };
  const result = icedVariants([plain, iced]);
  assert.deepEqual(result, [iced]);
  assert.equal(result[0], iced);
  assert.equal(plain.price_minor, 440000);
  assert.equal(icedVariants([{ id: 3, attributes: null }]).length, 1);
});
