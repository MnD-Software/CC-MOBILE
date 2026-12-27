require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  upcomingDates,
  giftDelivery,
} = require("../src/features/celebrations/upcoming.ts");
const { riderDistance } = require("../src/features/commerce/live-tracking.ts");
const { changedDetails } = require("../src/features/studio/design-copy.ts");
test("Hub rolls annual occasions in Kenya and schedules only in the future", () => {
  const now = Date.parse("2026-12-31T21:05:00Z");
  const dates = upcomingDates(
    [
      { month: 2, day: 29 },
      { month: 2, day: 31 },
      { month: 1, day: 1 },
      { month: 12, day: 31 },
      { month: 1, day: 2 },
    ],
    now,
  );
  assert.deepEqual(
    dates.map((d) => d.days),
    [0, 1, 58, 364],
  );
  assert.equal(dates[0].giftAt, "2027-01-01T06:00:00.000Z");
  assert.equal(dates[0].dayLabel, "Today");
  assert.equal(dates[1].dayLabel, "Tomorrow");
  assert.equal(giftDelivery(dates[0].giftAt, now), dates[0].giftAt);
  assert.equal(giftDelivery(dates[0].giftAt, now + 9 * 3600000), "");
  assert.equal(giftDelivery("invalid", now), "");
  assert.equal(
    upcomingDates([{ month: 1, day: 1 }], now + 9 * 3600000)[0].giftAt,
    "",
  );
});
test("studio differences describe only edited details, independent of add-on order", () => {
  const design = {
    name: "Berry",
    message: "Hi",
    selections: { cake: ["11"], extras: ["8", "10"], accent: ["#aabbcc"] },
  };
  assert.deepEqual(
    changedDetails(design, {
      ...design,
      selections: { ...design.selections, extras: ["10", "8"] },
    }),
    [],
  );
  assert.deepEqual(
    changedDetails(design, {
      ...design,
      message: "Yay",
      selections: { ...design.selections, accent: ["#ababab"] },
    }),
    ["Colours", "Message"],
  );
});
test("rider distance suppresses stale, missing, inaccurate and invalid fixes", () => {
  const p = { latitude: 0, longitude: 0, accuracy: 10, stale: false };
  const d = { latitude: 0, longitude: 0.01 };
  assert.equal(riderDistance(p, d), "1.1 km in a straight line");
  assert.equal(riderDistance(p, p), "Near your pin");
  for (const pos of [
    null,
    { ...p, stale: true },
    { ...p, accuracy: 500 },
    { ...p, latitude: 120 },
  ])
    assert.equal(riderDistance(pos, d), null);
  assert.equal(riderDistance(p, null), null);
});
