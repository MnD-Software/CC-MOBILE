require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const guide = require("../src/features/logistics/rider-guide.ts");
const day = "2026-12-31";
const due = Date.parse(day + "T09:00:00Z");
const active = {
  id: 8,
  name: "Trip 8",
  date: day,
  slot: "09:00 – 12:00",
  state: "started",
  stop_count: 2,
  done_count: 1,
  stops: [{ state: "done" }, { state: "en_route", destination: "Next branch" }],
};
test("dispatch uses Nairobi window ends, including a midnight rollover, without guessing unknown slots", () => {
  for (const slot of [
    "09:00 – 12:00",
    "9:00 AM to 12:00 PM",
    "12:00 EAT",
    "12:00:00",
    "12 PM",
    "09:00-12:00",
  ])
    assert.equal(guide.windowEnd(day, slot), due, slot);
  assert.equal(
    guide.windowEnd(day, "23:00 — 01:00"),
    Date.parse(day + "T22:00Z"),
  );
  for (const slot of [
    "",
    "Tomorrow",
    "AM",
    "24:60",
    "14 PM",
    "13:05-13:05",
    "15",
    "10:00 -",
    "2:65 PM",
  ])
    assert.equal(guide.windowEnd(day, slot), undefined);
  assert.equal(guide.windowEnd("2026-02-30", "09:00"), undefined);
});
test("guide follows the next real stop, prioritizes started trips and drops completed deadlines", () => {
  const ready = {
    ...active,
    state: "sent",
    accepted: true,
    not_ready_stop_ids: [],
    slot: "10:00",
  };
  assert.equal(guide.tripGuide(active), "Stop 2 · Next branch");
  assert.match(guide.tripGuide({ ...ready, accepted: false }), /accept/);
  assert.match(guide.tripGuide({ ...ready, not_ready_stop_ids: [77] }), /Wait/);
  assert.match(guide.tripGuide(ready), /Collect/);
  assert.equal([ready, active].sort(guide.dispatchOrder)[0], active);
  for (const trip of [
    { ...active, state: "done" },
    { ...active, done_count: 2 },
    { ...active, stops: [{ state: "done" }, { state: "failed" }] },
  ])
    assert.equal(guide.tripDeadline(trip), undefined);
  assert.equal(guide.tripDeadline(active), due);
});
test("new assignments are actionable and urgency escalates without repeating a warning every tick", () => {
  const trip = guide.asRide(active);
  const incoming = { id: "other", assigned: true, name: "Dispatch" };
  assert.equal(guide.rideSignals([trip], due - 901000).length, 0);
  assert.equal(guide.rideSignals([incoming], due)[0].title, "New trip");
  const signal = (ms) => guide.rideSignals([incoming, trip], due - ms)[0];
  assert.equal(signal(900000).key, signal(301000).key);
  assert.equal(signal(300000).priority, 1);
  assert.equal(signal(0).title, "Due now");
  assert.equal(signal(-180000).title, "3 min overdue");
  assert.notEqual(signal(300000).key, signal(0).key);
  assert.deepEqual(
    guide.reminders([trip], due - 899000).map((r) => r.lead),
    [5, 0],
  );
  assert.equal(guide.reminders([trip], due).length, 0);
});
function load(os) {
  const store = new Map(),
    scheduled = new Map(),
    events = [];
  let allowed = false;
  const n = {
    AndroidImportance: { HIGH: 4, NONE: 0 },
    SchedulableTriggerInputTypes: { DATE: "date" },
    setNotificationChannelAsync: async () => events.push("channel"),
    getNotificationChannelAsync: async () => ({ importance: 4 }),
    getPermissionsAsync: async () => ({ granted: allowed, canAskAgain: true }),
    requestPermissionsAsync: async () => {
      events.push("permission");
      allowed = true;
      return { granted: true };
    },
    getAllScheduledNotificationsAsync: async () => [...scheduled.values()],
    cancelScheduledNotificationAsync: async (key) => {
      events.push("cancel");
      scheduled.delete(key);
    },
    getPresentedNotificationsAsync: async () => [],
    scheduleNotificationAsync: async (req) => {
      events.push(req);
      if (req.trigger?.date) scheduled.set(req.identifier, req);
      return req.identifier;
    },
  };
  const orig = Module._load;
  Module._load = function (name, ...args) {
    if (name === "react-native") return { Platform: { OS: os } };
    if (name === "./notification-runtime")
      return { getNativeNotifications: () => n };
    if (name === "@react-native-async-storage/async-storage")
      return {
        getItem: async (k) => store.get(k),
        setItem: async (k, v) => store.set(k, v),
        multiRemove: async (keys) => keys.forEach((k) => store.delete(k)),
      };
    return orig.call(this, name, ...args);
  };
  try {
    delete require.cache[require.resolve("../src/native/rider-alerts.ts")];
    return { api: require("../src/native/rider-alerts.ts"), scheduled, events };
  } finally {
    Module._load = orig;
  }
}
for (const os of ["android", "ios"])
  test(
    os +
      " phone alerts are opt-in, deduplicated, private and removed after reschedule, completion or logout",
    async () => {
      const { api, scheduled, events } = load(os);
      const rider = "session-a",
        trip = {
          id: "8",
          name: "Private destination",
          assigned: true,
          due: Date.now() + 3600000,
        };
      await api.syncPhoneAlerts(rider, [trip]);
      assert.equal(events.length, 0);
      assert.equal(await api.enablePhoneAlerts(rider), true);
      assert.deepEqual(
        events,
        os === "ios" ? ["permission"] : ["channel", "permission"],
      );
      await api.syncPhoneAlerts(rider, [trip]);
      assert.equal(scheduled.size, 3);
      const original = events.length;
      await api.syncPhoneAlerts(rider, [trip]);
      await api.syncPhoneAlerts("another", []);
      assert.equal(events.length, original);
      const later = { ...trip, due: trip.due + 3600000 };
      await api.syncPhoneAlerts(rider, [later]);
      assert.equal(scheduled.size, 3);
      assert.equal(events.filter((e) => e === "cancel").length, 3);
      const extra = { ...trip, id: "11", due: undefined };
      await api.syncPhoneAlerts(rider, [later, extra], true);
      await api.syncPhoneAlerts(rider, [later, extra], true);
      assert.equal(
        events.filter((e) => e.content?.title === "New trip assigned").length,
        1,
      );
      assert.ok(!JSON.stringify(events).includes(trip.name));
      scheduled.set("unrelated", { identifier: "unrelated" });
      await api.syncPhoneAlerts(rider, []);
      assert.deepEqual([...scheduled.keys()], ["unrelated"]);
      await api.syncPhoneAlerts(rider, [later]);
      await api.disablePhoneAlerts(rider);
      assert.equal(await api.phoneAlertsOn(rider), false);
      assert.deepEqual([...scheduled.keys()], ["unrelated"]);
    },
  );

test("pickup hold identifies only blocked stops and never invents a kitchen or recipient", () => {
  const trip = {
    ...active,
    state: "sent",
    origin: "Westlands",
    name: "TRIP-122",
    stops: [
      { id: 9, name: "A", destination: "Private address" },
      { id: 11, name: "B" },
    ],
    not_ready_stop_ids: [9, 9, 123],
  };
  const hold = guide.pickupHold(trip);
  assert.equal(hold.count, 2);
  assert.match(hold.message, /Westlands.*TRIP-122.*Stop 1 .*A/);
  assert.doesNotMatch(hold.message, /Private address|Stop 2/);
  assert.ok(guide.matchesTrip(trip, "  westLANDS "));
  assert.ok(guide.matchesTrip(trip, "trip-12"));
  assert.ok(!guide.matchesTrip(trip, "unrelated"));
  assert.equal(guide.pickupHold({ ...trip, state: "done" }), undefined);
  assert.equal(
    guide.pickupHold({ ...trip, not_ready_stop_ids: [] }),
    undefined,
  );
});
