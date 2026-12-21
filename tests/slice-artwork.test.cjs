require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { sliceArtwork } = require("../src/features/commerce/slice-artwork.ts");

test("options find the cake's own slice even in a proxied secondary photo", () => {
  const url = "https://store.example/Blueberry-Delight-4.avif?fit=600";
  for (const src of [
    url,
    "/v1/app-media/source?url=" + encodeURIComponent(url),
  ]) {
    assert.deepEqual(sliceArtwork([{ src: "whole.jpg" }, { src }]), {
      src,
      x: 0.75,
      y: 0.75,
    });
  }
  for (const src of [
    "new.jpg",
    "broken%url",
    "unrelated.jpg?label=vanilla-photoroom.avif",
  ]) {
    assert.equal(sliceArtwork([{ src }]), null);
  }
  assert.equal(sliceArtwork([]), null);
});
