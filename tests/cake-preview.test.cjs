require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  cakeSceneConfig,
  sceneJson,
} = require("../src/features/studio/cake-scene.ts");
const { cakePreviewImage } = require("../src/features/studio/cake-preview.ts");

test("preview captures match the current design; a late snapshot cannot replace a newer cake", () => {
  const current = cakeSceneConfig({
    colour: "#FFFFFF",
    message: "Amani",
    candles: false,
    reduceMotion: false,
  });
  const uri = "data:image/png;base64,aGVsbG8=";
  const snapshot = { type: "cake-preview", key: sceneJson(current), uri };
  assert.equal(cakePreviewImage(snapshot, current), uri);
  assert.equal(
    cakePreviewImage(snapshot, { ...current, message: "Happy Birthday" }),
    null,
  );
  for (const bad of [
    null,
    {},
    { ...snapshot, uri: "https://example.test/cake.png" },
    { ...snapshot, uri: "data:image/png;base64," + "a".repeat(2_000_001) },
  ])
    assert.equal(cakePreviewImage(bad, current), null);
});
