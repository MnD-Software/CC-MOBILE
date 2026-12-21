require("./register.cjs");
const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  valentinesFor,
  seasonalPalette,
} = require("../src/features/editorial/valentine-season.ts");
const items = require("../src/features/editorial/valentines.json");
const now = Date.parse("2027-02-14T15:00:00+03:00");
const stories = items.map((s) => ({
  ...s,
  starts_at: "2026-12-20T09:00:00Z",
  ends_at: "2027-02-15T00:00:00+03:00",
  published: true,
  member_only: false,
  branch_names: [],
  segment: "all",
}));
test("the public collection owns the carousel only while published", () => {
  assert.deepEqual(
    valentinesFor([...stories].reverse(), now).map((e) => e.recipient),
    ["My love", "My bestie", "Just me"],
  );
  assert.equal(
    valentinesFor(stories, Date.parse(stories[0].ends_at)).length,
    0,
  );
  assert.equal(valentinesFor(stories.slice(1), now)[0].id, items[1].id);
  for (const fields of [
    { id: "other" },
    { published: false },
    { member_only: true },
    { branch_names: ["Private"] },
    { segment: "repeat" },
    { starts_at: "2027-02-18T00:00:00Z" },
  ])
    assert.deepEqual(valentinesFor([{ ...stories[0], ...fields }], now), []);
});
test("each completed app opening gets its own invitation, stale splash completions are ignored", () => {
  const {
    beginOpening,
    currentOpening,
  } = require("../src/components/ui/app-opening.ts");
  const first = beginOpening();
  assert.equal(currentOpening(), 0);
  first();
  const ready = currentOpening();
  assert.ok(ready > 0);
  first();
  assert.equal(currentOpening(), ready);
  const resume = beginOpening();
  first();
  assert.equal(currentOpening(), 0);
  resume();
  assert.ok(currentOpening() > ready);
});
test("the seasonal palette follows the display mode", () => {
  assert.notEqual(
    seasonalPalette(true).background,
    seasonalPalette(false).background,
  );
});

test("only one featured occasion takes over and a story or draft never does", () => {
  const festive = {
    ...stories[0],
    id: "xmas-1",
    occasion: "christmas",
    variation: 1,
    placement: "carousel",
    creative: {
      name: "Christmas",
      label: "Gift a cake",
      ink: "#103F35",
      accent: "#FFE2AB",
    },
  };
  const start = {
    ...festive,
    id: "xmas-0",
    variation: 0,
    placement: "invitation",
  };
  const other = { ...festive, id: "another", occasion: "weekend" };
  assert.deepEqual(
    valentinesFor([festive, start, other, { ...start, id: "older" }], now).map(
      (s) => s.id,
    ),
    ["xmas-0", "xmas-1"],
  );
  assert.deepEqual(
    valentinesFor(
      [
        { ...festive, placement: "story" },
        { ...start, published: false },
      ],
      now,
    ),
    [],
  );
  assert.equal(seasonalPalette(false, festive.creative).action, "#103F35");
  assert.equal(seasonalPalette(true, festive.creative).brandStrong, "#FFE2AB");
});
