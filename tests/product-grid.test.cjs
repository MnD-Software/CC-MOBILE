require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  productGrid,
  productGap,
} = require("../src/features/commerce/product-grid.ts");

test("search uses the extra space for more cakes instead of stretching the shop tiles", () => {
  for (const screen of [375, 390, 414, 430]) {
    const results = productGrid(screen - 20, 1);
    const shop = productGrid(screen - 20 - 86, 1);
    assert.equal(results.columns, 3);
    assert.equal(shop.columns, 2);
    assert.ok(results.tileWidth <= shop.tileWidth);
  }
});

test("grids fit small phones, large text and landscape without clipping or excessive growth", () => {
  for (const scale of [1, 1.2, 1.4, 2]) {
    for (const width of [0, 100, 210, 230, 300, 350, 410, 710, 1024]) {
      const { columns, tileWidth } = productGrid(width, scale);
      assert.ok(columns >= 1 && tileWidth >= 0);
      assert.ok(columns * tileWidth + (columns - 1) * productGap <= width);
      assert.ok(tileWidth <= Math.round(164 * scale));
      if (columns > 1) assert.ok(tileWidth >= Math.floor(110 * scale));
    }
  }
  assert.equal(productGrid(370, 1.4).columns, 2);
});
