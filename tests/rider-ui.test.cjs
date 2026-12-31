require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  ui,
  sample,
  stop,
  renderHTML,
  renderToStaticMarkup,
  el,
  setDark,
} = require("./helpers/rider-ui-render.cjs");

test("rider empty states explain dispatch visibility without inventing trips or payouts", () => {
  const html = renderHTML("empty");
  assert.match(html, /No active trips/);
  assert.match(html, /when dispatch sends them/);
  assert.doesNotMatch(html, /TRIP\/2026|KES 450|KES 300/);
});

test("rider distance separates quoted stops from travelled distance and keeps Odoo pay authoritative", () => {
  const trip = {
    ...sample,
    state: "sent",
    km_travelled: 0,
    stop_count: 2,
    pay_total: 437.35,
    stops: [
      { ...stop, quoted_km: 6.2 },
      { ...stop, id: 9002, quoted_km: 4.1 },
    ],
  };
  const html = renderToStaticMarkup(
    el(ui.RiderTripOverview, { showPay: true, trip }),
  );
  assert.match(html, /Quoted distance: 10.3 km/);
  assert.match(html, /DISPATCH KM/);
  assert.match(html, /Travelled: 0 km/);
  assert.doesNotMatch(html, /Pending|Distance pending/);
  assert.match(html, /KES 437.35/);
  assert.match(html, /Trip pay calculated by Odoo/);
  const card = renderToStaticMarkup(
    el(ui.RiderTripCard, {
      showPay: true,
      trip: { ...trip, km_travelled: 7.8 },
      onPress() {},
    }),
  );
  assert.match(card, /10.3 km/);
  assert.match(card, /View pickup/);
  assert.match(card, /KES 437.35/);
  const summary = renderToStaticMarkup(
    el(ui.RiderStopCard, { showPay: true, stop, index: 0 }),
  );
  assert.match(summary, /6.2 km quoted/);
  assert.match(summary, /KES 150/);
  const incomplete = renderToStaticMarkup(
    el(ui.RiderTripOverview, {
      showPay: true,
      trip: { ...trip, stops: [stop] },
    }),
  );
  assert.doesNotMatch(incomplete, /Quoted distance: 6.2/);
  assert.match(incomplete, /not returned by Odoo/);
  assert.equal(
    ui.dispatchDistance({
      ...trip,
      stops: [
        { ...stop, quoted_km: 0 },
        { ...stop, quoted_km: 4.1 },
      ],
    }),
    4.1,
  );
});

test("refresh indicates progress accessibly and prevents repeated presses", () => {
  const html = renderToStaticMarkup(
    el(ui.RiderIconButton, {
      icon: "refresh-outline",
      label: "Refresh trips",
      loading: true,
    }),
  );
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /aria-disabled="true"/);
  assert.match(
    renderToStaticMarkup(
      el(ui.RiderRefreshStatus, { fetching: true, updatedAt: 0 }),
    ),
    /Checking for updates/,
  );
});
test("rider cards render server counts, pay and accessible progress with a focused action", () => {
  const html = renderToStaticMarkup(
    el(ui.RiderTripCard, {
      showPay: true,
      trip: sample,
      onPress() {},
      featured: true,
    }),
  );
  assert.match(html, /1 of 3 stops complete/);
  assert.match(html, /KES 450/);
  assert.match(html, /aria-valuenow="1"/);
  assert.match(html, /Continue trip/);
  assert.match(html, /On the road/);
  assert.match(html, /Kilimani, Nairobi/);
  assert.doesNotMatch(html, /Parklands, Nairobi|Lavington, Nairobi/);
  assert.match(html, /18.6 km/);
  assert.doesNotMatch(html, /Accept trip|Start trip/);
});
test("rider navigation exposes selected tabs and section expansion state", () => {
  const html = renderHTML("earnings");
  assert.match(html, /aria-selected="true"[^>]*[\s\S]*?Earnings/);
  assert.match(html, /Choose a date range/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /KES 3,150/);
  assert.match(html, /KES 1,950/);
});
test("rider actions preserve disabled and busy accessibility and support dark appearance", () => {
  setDark(true);
  const html = renderToStaticMarkup(
    el(ui.RiderButton, {
      label: "Confirm delivery",
      disabled: true,
      loading: true,
    }),
  );
  assert.match(html, /aria-disabled="true"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(renderHTML("trips", true), /background:#141016/);
  setDark(false);
});

test("internal trips keep routes and distance without zero or nonzero rider pay", () => {
  for (const amount of [0, 450]) {
    const entry = { ...stop, pay_amount: amount, quoted_km: 5.2 };
    const trip = {
      ...sample,
      stops: [entry],
      stop_count: 1,
      done_count: 0,
      pay_total: amount,
    };
    const html = [
      el(ui.RiderTripList, {
        trips: [trip],
        scope: "live",
        showPay: false,
        onSelect() {},
      }),
      el(ui.RiderTripOverview, { trip, showPay: false }),
      el(ui.RiderStopCard, { stop: entry, index: 0, showPay: false }),
    ]
      .map((n) => renderToStaticMarkup(n))
      .join("");
    assert.doesNotMatch(html, /KES|TRIP PAY|Trip pay calculated|Earnings/);
    assert.match(html, /5\.2 km/);
    assert.match(html, /Continue trip/);
  }
});

test("the route card shows a timed next stop and details open that stop first", () => {
  const detail = renderHTML("detail");
  assert.match(detail, /10 min left/);
  assert.match(detail, /Stop 2 .*Kilimani/);
  const nextButton = detail.match(/<button[^>]*Next stop, Stop 2[^>]*>/)?.[0];
  assert.match(nextButton, /aria-expanded="true"/);
  assert.match(renderHTML("trips"), /Review trip/);
});

test("a large shift initially renders six routes and highlights the active trip", () => {
  const trips = Array.from({ length: 30 }, (_, i) => ({
    ...sample,
    id: i,
    name: "Route-" + (100 + i),
    state: i === 29 ? "started" : "sent",
    accepted: false,
  }));
  const html = renderToStaticMarkup(
    el(ui.RiderTripList, {
      showPay: false,
      scope: "live",
      trips,
      onSelect() {},
    }),
  );
  assert.ok(html.indexOf("Route-129") < html.indexOf("Route-100"));
  assert.doesNotMatch(html, /Route-120/);
  assert.match(html, /Show more trips \(24\)/);
  assert.match(html, /Find a trip by reference or pickup/);
});
