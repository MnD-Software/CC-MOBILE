require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  createOrderActivitySync,
  deliveryEstimate,
  selectActivityOrder,
  trackableOrder,
} = require("../src/native/order-activity-controller.ts");

const paid = {
  reference: "APP-2026-123456789012345",
  order_number: "CC12345678",
  payment_state: "completed",
  paid_at: "2026-12-23T10:00:00Z",
  total_minor: 26500,
  status: "paid",
};

test("only a fresh delivery estimate can replace an update time", async () => {
  const now = Date.now();
  const order = {
    ...paid,
    status: "out_for_delivery",
    fulfilment: "delivery",
    estimated_arrival_at: new Date(now + 900000).toISOString(),
    eta_valid_until: new Date(now + 60000).toISOString(),
  };
  assert.match(deliveryEstimate(order, now).label, /EAT$/);
  assert.equal(deliveryEstimate(order, now + 60001), undefined);
  assert.equal(
    deliveryEstimate({ ...order, fulfilment: "pickup" }, now),
    undefined,
  );
  assert.equal(deliveryEstimate({ ...order, status: "ready" }, now), undefined);
  assert.equal(
    deliveryEstimate({ ...order, eta_valid_until: "bad" }, now),
    undefined,
  );
  const { sync, events } = device();
  await sync("member", order, now);
  assert.equal(events[0][3], now + 60000);
  await sync("member", { ...order, estimated_arrival_at: null }, now + 1);
  assert.equal(events[1][1].arrivalLabel, undefined);
});

test("only the tracked order may show a completion tick", async () => {
  for (const match of [true, false]) {
    const { sync, events } = device();
    await sync("member", paid, Date.now() - 1000);
    await sync("member", undefined, Date.now(), [
      {
        ...paid,
        reference: match ? paid.reference : "APP-OTHER",
        status: "completed",
      },
    ]);
    assert.equal(events.at(-1)[2]?.stage, match ? "completed" : undefined);
    if (!match) assert.equal(events[1][1], "immediate");
  }
});

test("direct tracking honours older orders, closed orders and newer detail responses", () => {
  const older = { ...paid, reference: "APP-older", order_number: "CC87654321" };
  const now = Date.now();
  const select = (order, hidden = [], at = now) =>
    selectActivityOrder(
      [paid],
      now - 5000,
      hidden,
      older.order_number,
      order,
      at,
    ).order;
  assert.equal(select(older), older);
  assert.equal(select(older, [older.reference]), paid);
  assert.equal(select(older, [], now - 121000), paid);
  assert.equal(
    selectActivityOrder(
      [paid],
      now - 5000,
      [],
      paid.reference,
      { ...paid, status: "completed" },
      now,
    ).order,
    undefined,
  );
  assert.equal(
    selectActivityOrder([paid, older], now, [], older.order_number).order,
    older,
  );
});

function device(getSimba) {
  const events = [];
  const instances = new Set();
  let next = 0;
  const factory = {
    getInstances: () => [...instances],
    start(props, url, stale) {
      events.push(["start", props, url, stale.getTime()]);
      const id = String(++next);
      const activity = {
        getId: () => id,
        async update(props, stale) {
          events.push(["update", props, stale.getTime()]);
        },
        async end(policy, props) {
          events.push(["end", policy, props]);
          instances.delete(activity);
        },
      };
      instances.add(activity);
      return activity;
    },
  };
  let active = true;
  const sync = createOrderActivitySync(
    () => factory,
    () => active,
    undefined,
    getSimba,
  );
  return {
    events,
    instances,
    sync,
    setActive(value) {
      active = value;
    },
  };
}

test("the confirmation uses a shared portrait and still starts if it is unavailable", async () => {
  const uri = "file:///shared/cake-city-chef-v1.png";
  for (const available of [true, false]) {
    const { events, sync } = device(async () => {
      if (!available) throw Error("No app group");
      return uri;
    });
    await sync("member", paid, Date.now());
    assert.equal(events[0][1].simbaUri, available ? uri : undefined);
    await sync("member", { ...paid, status: "preparing" }, Date.now() + 1);
    assert.equal(events[1][1].simbaUri, undefined);
  }
});

test("paid order starts once, links to the correct order, updates and ends", async () => {
  const { events, sync } = device();
  const now = Date.now() - 60000;
  await sync("member", paid, now);
  assert.equal(events[0][1].compactLabel, "Confirmed");
  assert.equal(events[0][1].stage, "paid");
  assert.equal(events[0][2], "cakecity://order/CC12345678");
  assert.equal(events[0][3], now + 120000);
  await sync("member", paid, now + 10000);
  await sync("member", paid, now + 46000);
  await sync("member", { ...paid, status: "out_for_delivery" }, now + 50000);
  await sync("member", paid, now + 30000);
  await sync("member", { ...paid, status: "completed" }, now + 55000);
  assert.deepEqual(
    events.map((e) => e[0]),
    ["start", "update", "update", "update", "end"],
  );
  assert.equal(events[2][1].compactLabel, "On the way");
  assert.equal(events[2][1].stage, "out_for_delivery");
  assert.equal(events[3][1].stage, "completed");
  assert.ok(events[4][1].after > Date.now());
  assert.equal(events[4][2].stage, "completed");
});

test("Island artwork receives the same fulfilment choice from Home and Track order without the checkout details", async () => {
  for (const fulfilment of ["pickup", "delivery"]) {
    const { events, sync } = device();
    const now = Date.now() - 1000;
    await sync("member", { ...paid, fulfilment }, now);
    await sync(
      "member",
      {
        ...paid,
        status: "ready",
        snapshot: { checkout: { fulfilment, address: "Private" } },
      },
      now + 500,
    );
    assert.equal(events[0][1].fulfilment, fulfilment);
    assert.equal(events[1][1].fulfilment, fulfilment);
    assert.equal(events[1][1].stage, "ready");
    assert.ok(!JSON.stringify(events).includes("Private"));
  }
});

test("ignore unverified, terminal, malformed, stale and background snapshots", async () => {
  for (const change of [
    { paid_at: null },
    { payment_state: "pending" },
    { status: "reversed" },
    { status: "unknown" },
    { status: "cancelled" },
    { status: "completed" },
    { order_number: undefined, reference: "APP-foo?untrusted" },
  ])
    assert.equal(trackableOrder({ ...paid, ...change }), false);
  const { sync, events, setActive } = device();
  await sync("a", paid, Date.now() - 121000);
  setActive(false);
  await sync("a", paid, Date.now());
  assert.equal(events.length, 0);
});

test("dismissal is respected, full legacy app links remain routable, and logout clears tracking", async () => {
  const { sync, events, instances } = device();
  await sync("a", paid, Date.now() - 60000);
  instances.clear();
  await sync("a", paid, Date.now());
  assert.equal(events.length, 1);
  await sync("b", { ...paid, order_number: undefined }, Date.now());
  assert.equal(events[1][2], "cakecity://order/" + paid.reference);
  await sync(undefined);
  assert.equal(instances.size, 0);
  await Promise.all([sync("a", paid, Date.now()), sync(undefined)]);
  assert.equal(events.length, 3);
});
