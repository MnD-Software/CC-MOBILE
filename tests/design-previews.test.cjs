require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const load = Module._load;
const disk = new Map();
Module._load = function (id, ...rest) {
  if (id === "@react-native-async-storage/async-storage")
    return {
      getItem: (key) => disk.get(key),
      setItem: (key, value) => disk.set(key, value),
      removeItem: (key) => disk.delete(key),
    };
  return load.call(this, id, ...rest);
};
const previews = require("../src/features/studio/design-previews.ts");
Module._load = load;

test("saved previews only match the owner and exact design revision", async () => {
  const drafts = [{ id: "a", updated_at: "1" }];
  const saved = { a: { at: "1", uri: "data:image/png;base64,YWJj" } };
  previews.savePreviews("one", drafts, saved);
  assert.deepEqual(previews.warmPreviews("one", drafts), saved);
  assert.deepEqual(await previews.readPreviews("two", drafts), {});
  assert.deepEqual(
    await previews.readPreviews("one", [{ id: "a", updated_at: "2" }]),
    {},
  );
  assert.deepEqual(
    previews.matchingPreviews(
      { a: { at: "1", uri: "https://invalid" } },
      drafts,
    ),
    {},
  );
  assert.deepEqual(
    previews.matchingPreviews(
      { a: { at: "1", uri: saved.a.uri + "A".repeat(1200000) } },
      drafts,
    ),
    {},
  );
  await previews.clearPreviews();
  assert.equal(disk.size, 0);
  assert.deepEqual(await previews.readPreviews("one", drafts), {});
});
