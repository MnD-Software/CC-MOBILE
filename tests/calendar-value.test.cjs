require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calendarParts,
  calendarValue,
  moveMonth,
} = require("../src/components/ui/calendar-value.ts");
test("date-only selections retain their exact day across leap and year boundaries", () => {
  const jan = calendarParts("2028-01-31", false);
  assert.equal(calendarValue(moveMonth(jan, 1), false), "2028-02-29");
  assert.equal(calendarValue(moveMonth(jan, -1), false), "2027-12-31");
  assert.equal(
    calendarValue(calendarParts("2026-12-18", false), false),
    "2026-12-18",
  );
});
test("Nairobi picker times round-trip even when the server date is the previous day", () => {
  const instant = "2026-12-31T21:25:00.000Z";
  const local = calendarParts(instant, true);
  assert.deepEqual(local, {
    year: 2027,
    month: 0,
    day: 1,
    hour: 0,
    minute: 25,
  });
  assert.equal(calendarValue(local, true), instant);
});
