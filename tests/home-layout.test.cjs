const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const {
  homeLayout,
  occasionGap,
  collectionGap,
} = require("../src/features/commerce/home-layout.ts");

test("Home keeps carousel paging exact and fits two cakes across on phones", () => {
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    const {
      contentWidth,
      heroHeight,
      collectionCardWidth,
      productCardWidth,
      occasionWidth,
      occasionSize,
    } = homeLayout(width, height, 1);
    assert.equal(contentWidth, Math.min(width, 600) - 32);
    assert.ok(
      height <= 700
        ? heroHeight >= 168 && heroHeight < 194
        : heroHeight >= 194 && heroHeight <= 236,
    );
    assert.ok(2 * collectionCardWidth + collectionGap <= contentWidth);
    assert.ok(2 * productCardWidth + 13 <= contentWidth);
    const count = width >= 600 ? 6 : width >= 390 ? 4 : 3;
    assert.ok(occasionWidth >= 82);
    assert.equal(
      count * occasionWidth + (count - 1) * occasionGap,
      contentWidth,
    );
    assert.ok(occasionSize >= 44 && occasionSize < occasionWidth);
  }
});

test("Occasions keep their text budget and expand to complete rows", () => {
  for (const scale of [1, 1.1, 1.25, 1.5, 2, 3]) {
    for (let width = 320; width <= 600; width++) {
      const { contentWidth, occasionColumns, occasionWidth, gridWidth } =
        homeLayout(width, 844, scale);
      assert.ok(occasionWidth >= 82 * scale);
      assert.ok(gridWidth >= occasionWidth);
      const columns = Math.min(3, occasionColumns);
      assert.equal(6 % columns, 0);
      assert.ok(
        Math.abs(
          columns * gridWidth + (columns - 1) * occasionGap - contentWidth,
        ) < 0.01,
      );
      assert.ok(
        Math.abs(
          occasionColumns * occasionWidth +
            (occasionColumns - 1) * occasionGap -
            contentWidth,
        ) < 0.01,
      );
    }
  }
});

test("Home leaves room for larger type and shorter screens", () => {
  for (const width of [320, 360, 390, 430, 600]) {
    const standard = homeLayout(width, 932, 1);
    const large = homeLayout(width, 932, 1.5);
    for (const key of [
      "collectionCardWidth",
      "productCardWidth",
      "occasionWidth",
    ]) {
      assert.ok(large[key] > standard[key]);
      assert.ok(large[key] <= large.contentWidth);
    }
    assert.equal(standard.contentWidth, large.contentWidth);
  }
  assert.ok(
    homeLayout(430, 680, 1).heroHeight < homeLayout(430, 932, 1).heroHeight,
  );
});
