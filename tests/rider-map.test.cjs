require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  riderMapPoints,
  riderDirectionsUrl,
} = require("../src/features/logistics/rider-map-model.ts");

test("dispatch directions keep origin and waypoint order and reject unsafe URLs", () => {
  const route =
    "https://www.google.com/maps/dir/?api=1&origin=HQ&waypoints=Branch%7CStop&destination=Customer";
  assert.equal(riderDirectionsUrl(route), route);
  for (const invalid of [
    null,
    "http://www.google.com/maps/dir/",
    "https://www.google.com.attacker.example/maps/dir/",
    "https://user:secret@www.google.com/maps/dir/",
    "javascript:alert(1)",
    "https://www.google.com/search?q=maps",
  ])
    assert.equal(riderDirectionsUrl(invalid), null);
});

test("rider map rejects absent and invalid coordinates without moving stop numbers", () => {
  const stops = [
    { id: 1 },
    { id: 2, lat: 0, lng: 0 },
    { id: 3, lat: 91, lng: 36 },
    { id: 4, lat: -1.3, lng: Infinity },
    {
      id: 5,
      lat: -1.3,
      lng: 36.8,
      destination: "Delivery address",
      state: "en_route",
    },
  ];
  const points = riderMapPoints(stops);
  assert.equal(points.length, 1);
  assert.equal(points[0].number, 5);
  assert.equal(points[0].latitude, -1.3);
  assert.equal(points[0].longitude, 36.8);
  assert.equal(points[0].title, "Delivery address");
  assert.deepEqual(riderMapPoints([]), []);
  assert.equal(riderMapPoints([stops[4]], 3)[0].number, 4);
});
