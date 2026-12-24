require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { productGrid } = require("../src/features/commerce/product-grid.ts");

test("search and saved cakes use two comfortable columns on phones", () => {
  for (const screen of [320, 360, 375, 390, 414, 430, 440]) {
    const results = productGrid(screen - 20, 1, true);
    assert.equal(results.columns, 2);
    assert.ok(results.tileWidth >= 136 && results.tileWidth <= 182);
    if (screen >= 375) {
      const shop = productGrid(screen - 20 - 86, 1);
      assert.equal(shop.columns, 2);
      assert.ok(results.tileWidth > shop.tileWidth);
    }
  }
  assert.ok(productGrid(710, 1, true).columns >= 4);
});

test("grids fit small phones, large text and landscape without clipping", () => {
  for (const full of [false, true]) {
    for (const scale of [1, 1.2, 1.4, 2]) {
      for (const width of [0, 100, 210, 230, 300, 350, 410, 710, 1024]) {
        const { columns, tileWidth, gap, inset } = productGrid(
          width,
          scale,
          full,
        );
        assert.ok(columns >= 1 && tileWidth >= 0);
        const occupied = columns * tileWidth + (columns - 1) * gap + 2 * inset;
        assert.ok(occupied <= width && occupied >= width - 1);
        assert.ok(tileWidth <= Math.round((full ? 182 : 164) * scale));
        if (columns > 1)
          assert.ok(tileWidth >= Math.floor((full ? 136 : 110) * scale));
      }
    }
  }
  assert.equal(productGrid(370, 1.4).columns, 2);
  assert.equal(productGrid(370, 1.4, true).columns, 1);
});
