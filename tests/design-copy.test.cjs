require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  designCode,
  readDesignCode,
} = require("../src/features/studio/design-copy.ts");
const draft = {
  name: "Crème brûlée",
  id: "private",
  message: "Happy birthday 🎂",
  selections: {
    cake: ["32"],
    variant: ["17"],
    extras: ["91"],
    tier_colours: ["#ffffff", "#aaaaaa"],
    tiers: ["2"],
    number: ["11"],
    topper: ["Joy"],
    shape: ["square"],
    unrelated: ["private"],
  },
};
test("a shared design opens as a separate, editable recipe with no account or price data", () => {
  const code = designCode(draft);
  const result = readDesignCode("Open this in Cake Studio\n" + code);
  assert.equal(result.message, draft.message);
  assert.equal(result.name, draft.name);
  assert.deepEqual(
    result.selections.tier_colours,
    draft.selections.tier_colours,
  );
  assert.deepEqual(result.selections.extras, ["91"]);
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(result.id, undefined);
  assert.equal(result.selections.saved_step[0], "0");
});
test("reject damaged and oversized invitations and invalid decorations", () => {
  for (const code of [
    "",
    "CC25-xyz",
    "CC25-" + "A".repeat(5000),
    designCode(draft).slice(0, -8),
  ])
    assert.equal(readDesignCode(code), null);
  assert.throws(() =>
    designCode({
      ...draft,
      selections: { ...draft.selections, accent: ["url(remote)"] },
    }),
  );
});
