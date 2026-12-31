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
    const count = width >= 600 ? 6 : width >= 360 ? 4 : 3;
    assert.equal(homeLayout(width, height, 1).occasionColumns, count);
    assert.ok(occasionWidth >= 74);
    assert.ok(
      count * occasionWidth + (count - 1) * occasionGap <= contentWidth,
    );
    assert.equal(occasionWidth + occasionGap - occasionSize, 16);
    assert.ok(occasionSize >= 44 && occasionSize < occasionWidth);
  }
});

test("Occasions keep their text budget and expand to complete rows", () => {
  for (const scale of [1, 1.1, 1.25, 1.5, 2, 3]) {
    for (let width = 320; width <= 600; width++) {
      const { contentWidth, occasionColumns, occasionWidth, occasionSize } =
        homeLayout(width, 844, scale);
      const { compactLabels, gridSpan } = homeLayout(width, 844, scale);
      const min = (compactLabels ? 74 : 82) * scale;
      assert.ok(occasionWidth >= min);
      assert.equal(
        occasionSize,
        Math.min(92, occasionWidth + occasionGap - 16),
      );
      const columns = Math.min(3, occasionColumns);
      assert.equal(6 % columns, 0);
      assert.ok(
        Math.abs(
          columns * occasionWidth + (columns - 1) * occasionGap - gridSpan,
        ) < 0.01,
      );
      assert.ok(gridSpan <= contentWidth + 0.01);
      assert.ok(
        occasionColumns * occasionWidth + (occasionColumns - 1) * occasionGap <=
          contentWidth + 0.01,
      );
    }
  }
});

test("Occasion circles keep a close pitch in both views across phone widths", () => {
  for (const scale of [0.85, 1, 1.05, 1.1, 1.15, 1.2]) {
    for (let width = 320; width <= 600; width++) {
      const {
        contentWidth,
        occasionWidth,
        occasionSize,
        occasionColumns,
        gridSpan,
      } = homeLayout(width, 844, scale);
      const pitch = occasionWidth + occasionGap;
      assert.equal(pitch - occasionSize, 16);
      assert.equal(
        occasionColumns,
        Math.min(6, Math.floor((contentWidth + occasionGap) / pitch)),
      );
      assert.equal(
        gridSpan + occasionGap,
        Math.min(3, occasionColumns) * pitch,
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
