require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const storage = new Map();
const original = Module._load;
Module._load = function (name, ...args) {
  if (name === "react-native") return { Platform: { OS: "android" } };
  if (name === "expo-crypto")
    return { randomUUID: require("node:crypto").randomUUID };
  if (name === "expo-secure-store")
    return {
      getItemAsync: async (key) => storage.get(key) ?? null,
      setItemAsync: async (key, value) => storage.set(key, value),
      deleteItemAsync: async (key) => storage.delete(key),
    };
  return original.call(this, name, ...args);
};
process.env.EXPO_PUBLIC_ODOO_RIDER_API_URL =
  "https://rider.example.invalid/cake/api/rider/v1";
process.env.EXPO_PUBLIC_ODOO_RIDER_DATABASE = "cake-test";
const api = require("../src/features/logistics/odoo-rider-api.ts");
const mockLoader = Module._load;
Module._load = original;
const calls = [];
let reply = { ok: true };
let status = 200;
global.fetch = async (url, options) => {
  calls.push({ url, options });
  return { status, ok: status >= 200 && status < 300, json: async () => reply };
};

test("trip lists load dispatch quotes from detail with bounded GET requests", async () => {
  const savedFetch = global.fetch;
  status = 200;
  reply = {
    ok: true,
    api_key: "synthetic-distance-key",
    expires_at: "2099-01-01 00:00:00",
    rider: { name: "Synthetic rider" },
  };
  await api.signInRider("254700000000", "synthetic-password");
  const stop = {
    id: 91,
    name: "Delivery",
    kind_label: "Customer",
    state: "planned",
    destination: "Test address",
    quoted_km: 12.5,
    actual_km: 0,
    claim_km: 0,
    review_state: "none",
    pay_amount: 222.35,
  };
  const base = {
    name: "Test trip",
    state: "sent",
    date: "2026-12-16",
    origin: "Dispatch branch",
    slot: null,
    accepted: false,
    stop_count: 1,
    done_count: 0,
    km_travelled: 0,
    pay_total: 222.35,
    directions_url: null,
    proof_of_delivery: "none",
  };
  const trips = Array.from({ length: 6 }, (_, index) => ({
    ...base,
    id: index + 1,
    ...(index === 5 ? { stops: [stop] } : {}),
  }));
  let active = 0,
    maximum = 0;
  const paths = [];
  try {
    global.fetch = async (url, options) => {
      assert.equal(options.method, "GET");
      paths.push(url);
      if (url.includes("?scope="))
        return {
          status: 200,
          ok: true,
          json: async () => ({ ok: true, trips }),
        };
      active++;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setImmediate(resolve));
      active--;
      const id = Number(url.split("/").at(-1));
      if (id === 5)
        return {
          status: 503,
          ok: false,
          json: async () => ({ ok: false, error: "Temporary outage" }),
        };
      return {
        status: 200,
        ok: true,
        json: async () => ({
          ok: true,
          trip: { ...trips[id - 1], stops: [stop] },
        }),
      };
    };
    const watch = await api.riderApi.trips("live", false);
    assert.equal(watch.length, 6);
    assert.equal(paths.length, 1);
    paths.length = 0;
    const result = await api.riderApi.trips();
    assert.equal(result.length, 6);
    assert.equal(result[0].stops[0].quoted_km, 12.5);
    assert.equal(result[0].km_travelled, 0);
    assert.equal(result[0].pay_total, 222.35);
    assert.equal(result[4].stops, undefined);
    assert.ok(maximum <= 4);
    assert.equal(paths.length, 6);
    assert.ok(!paths.some((path) => path.endsWith("/trips/6")));
  } finally {
    global.fetch = savedFetch;
    await api.clearRiderSession();
  }
});
test("Odoo rider contract uses secure per-rider keys, explicit database, and clears expired access", async () => {
  reply = {
    ok: true,
    api_key: "synthetic-test-key",
    expires_at: "2099-01-01 00:00:00",
    rider: { name: "Test Rider" },
  };
  await api.signInRider(" 254700000000 ", "synthetic-password");
  assert.equal(calls[0].options.headers["X-Odoo-Database"], "cake-test");
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    login: "254700000000",
    password: "synthetic-password",
    device: "android Cake City",
  });
  assert.equal(storage.size, 1);
  reply = { ok: true };
  await api.riderRequest("/trips/412/start", {});
  assert.equal(
    calls.at(-1).options.headers.Authorization,
    "Bearer synthetic-test-key",
  );
  assert.equal(calls.at(-1).options.method, "POST");
  status = 400;
  reply = { ok: false, error: "Kitchen has not released this delivery" };
  await assert.rejects(api.riderRequest("/trips/412/start", {}), {
    message: reply.error,
  });
  assert.ok(await api.riderSession());
  status = 401;
  await assert.rejects(
    api.riderRequest("/me"),
    (error) => error.status === 401,
  );
  assert.equal(await api.riderSession(), null);
  assert.equal(storage.size, 0);
});

test("owner-selected live host omits the testing database header", async () => {
  process.env.EXPO_PUBLIC_ODOO_RIDER_API_URL =
    "https://ccos.cakecity.co.ke/cake/api/rider/v1";
  process.env.EXPO_PUBLIC_ODOO_RIDER_DATABASE = "stale-test-setting";
  delete process.env.EXPO_PUBLIC_LOCAL_REVIEW;
  delete require.cache[
    require.resolve("../src/features/logistics/odoo-rider-api.ts")
  ];
  Module._load = mockLoader;
  const live = require("../src/features/logistics/odoo-rider-api.ts");
  Module._load = original;
  assert.equal(live.odooRiderEnabled, true);
  status = 200;
  reply = {
    ok: true,
    api_key: "synthetic-live-key",
    expires_at: "2099-01-01 00:00:00",
    rider: { name: "Synthetic rider" },
  };
  await api.signInRider("254700000000", "synthetic-password");
  assert.equal(await live.riderSession(), null);
  for (const kind of ["proof", "gps"]) {
    assert.notEqual(
      live.riderQueueKey(kind, 412),
      api.riderQueueKey(kind, 412),
    );
    assert.notEqual(
      live.riderQueueKey(kind, 412),
      "cakecity.odoo-" + kind + ".412",
    );
  }
  await live.signInRider("254700000000", "synthetic-password");
  assert.equal(
    calls.at(-1).url,
    "https://ccos.cakecity.co.ke/cake/api/rider/v1/login",
  );
  assert.equal(
    Object.hasOwn(calls.at(-1).options.headers, "X-Odoo-Database"),
    false,
  );
  assert.equal(
    Object.hasOwn(calls.at(-1).options.headers, "Authorization"),
    false,
  );
  reply = { ok: true };
  await live.riderRequest("/me");
  assert.equal(
    calls.at(-1).url,
    "https://ccos.cakecity.co.ke/cake/api/rider/v1/me",
  );
  assert.equal(
    Object.hasOwn(calls.at(-1).options.headers, "X-Odoo-Database"),
    false,
  );
  await live.clearRiderSession();
  const builds = require("../eas.json").build;
  for (const name of ["development", "preview", "production"]) {
    assert.equal(
      builds[name].env.EXPO_PUBLIC_ODOO_RIDER_API_URL,
      process.env.EXPO_PUBLIC_ODOO_RIDER_API_URL,
    );
    assert.equal(builds[name].env.EXPO_PUBLIC_ODOO_RIDER_DATABASE, undefined);
  }
  assert.equal(builds.testflight.extends, "preview");
  assert.equal(builds.beta.env.EXPO_PUBLIC_ODOO_RIDER_DISABLED, "1");
  process.env.EXPO_PUBLIC_ODOO_RIDER_DATABASE = "";
});

test("isolated review cannot use the selected live rider API", async () => {
  process.env.EXPO_PUBLIC_LOCAL_REVIEW = "1";
  delete require.cache[
    require.resolve("../src/features/logistics/odoo-rider-api.ts")
  ];
  Module._load = mockLoader;
  const review = require("../src/features/logistics/odoo-rider-api.ts");
  Module._load = original;
  assert.equal(review.odooRiderEnabled, false);
  const before = calls.length;
  await assert.rejects(review.riderRequest("/me"));
  assert.equal(calls.length, before);
  delete process.env.EXPO_PUBLIC_LOCAL_REVIEW;
});

test("isolated beta explicitly disables an inherited rider API host", async () => {
  process.env.EXPO_PUBLIC_ODOO_RIDER_DISABLED = "1";
  delete require.cache[
    require.resolve("../src/features/logistics/odoo-rider-api.ts")
  ];
  Module._load = mockLoader;
  const beta = require("../src/features/logistics/odoo-rider-api.ts");
  Module._load = original;
  assert.equal(beta.odooRiderEnabled, false);
  const before = calls.length;
  await assert.rejects(beta.riderRequest("/me"));
  assert.equal(calls.length, before);
  delete process.env.EXPO_PUBLIC_ODOO_RIDER_DISABLED;
});

test("read-only rider mode permits login but blocks trip writes and GPS before fetch", async () => {
  process.env.EXPO_PUBLIC_ODOO_RIDER_READ_ONLY = "1";
  delete require.cache[
    require.resolve("../src/features/logistics/odoo-rider-api.ts")
  ];
  Module._load = mockLoader;
  const review = require("../src/features/logistics/odoo-rider-api.ts");
  Module._load = original;
  assert.equal(review.odooRiderReadOnly, true);
  status = 200;
  reply = {
    ok: true,
    api_key: "synthetic-read-key",
    expires_at: "2099-01-01 00:00:00",
    rider: { name: "Synthetic rider" },
  };
  await review.signInRider("254700000000", "synthetic-password");
  const before = calls.length;
  for (const path of [
    "/trips/412/start",
    "/trips/412/locations",
    "/stops/9031/deliver",
  ])
    await assert.rejects(review.riderRequest(path, {}), /viewing only/);
  assert.equal(calls.length, before);
  await review.clearRiderSession();
  delete process.env.EXPO_PUBLIC_ODOO_RIDER_READ_ONLY;
});

test("Odoo blank fields and numeric contacts are safe while workflow fields remain strict", () => {
  const choices = { fail_kinds: [], ask_kinds: [], cash_methods: [] };
  const profile = api.profileSchema.parse({
    rider: {
      name: "Synthetic",
      type: "own",
      phone: null,
      vehicle: false,
      paid_per_trip: false,
    },
    choices,
  });
  assert.equal(profile.rider.phone, "");
  assert.equal(profile.rider.vehicle, "");
  assert.equal(api.showsTripPay(profile), false);
  assert.equal(api.showsTripPay(undefined), false);
  for (const type of [
    "own",
    "courier",
    "internal",
    "employee",
    "internal_transport",
    "unknown",
  ]) {
    const rider = { ...profile.rider, type, paid_per_trip: true };
    assert.equal(
      api.showsTripPay({ rider, choices }),
      ["own", "courier"].includes(type),
    );
    assert.equal(
      api.showsTripPay({
        rider: { ...rider, paid_per_trip: undefined },
        choices,
      }),
      false,
    );
  }
  const stop = api.stopSchema.parse({
    id: 1,
    state: "planned",
    name: "Test",
    kind_label: "Customer",
    destination: false,
    items: false,
    contacts: [{ role: "Client", name: false, phone: 712345678, tel: false }],
    note: null,
    actual_km: 0,
    quoted_km: 4,
    claim_km: 0,
    review_state: false,
    pay_amount: false,
  });
  assert.equal(stop.contacts[0].phone, "712345678");
  assert.equal(stop.destination, "");
  assert.equal(stop.pay_amount, undefined);
  assert.throws(() => api.stopSchema.parse({ ...stop, state: "unknown" }));
});

test("bad dispatch responses use a readable retry message without raw validation data", async () => {
  status = 200;
  reply = {
    ok: true,
    api_key: "synthetic-only",
    expires_at: "2099-01-01 00:00:00",
    rider: { name: "Synthetic" },
  };
  await api.signInRider("254700000000", "synthetic-password");
  try {
    reply = { ok: true, trips: [{ id: 2 }] };
    await assert.rejects(
      api.riderApi.trips(),
      (err) =>
        err instanceof api.RiderApiError &&
        err.status === 502 &&
        /Refresh/.test(err.message) &&
        !/expected string/i.test(err.message),
    );
    reply = null;
    await assert.rejects(api.riderApi.me(), api.RiderApiError);
  } finally {
    await api.clearRiderSession();
  }
});

test("CCOS accepts UTC or offset session dates and refuses expired or invalid replies", async () => {
  status = 200;
  for (const expires_at of [
    "2099-01-01 00:00:00",
    "2099-01-01T00:00:00Z",
    "2099-01-01T03:00:00+03:00",
  ]) {
    reply = {
      ok: true,
      api_key: "synthetic",
      rider: { name: "Rider" },
      expires_at,
    };
    await api.signInRider("Rider-X", "fake");
    assert.equal((await api.riderSession()).expires_at, expires_at);
  }
  await api.clearRiderSession();
  for (const expires_at of ["2020-01-01 00:00:00", "bad"]) {
    reply = { ...reply, expires_at };
    await assert.rejects(api.signInRider("Rider-X", "fake"), api.RiderApiError);
    assert.equal(await api.riderSession(), null);
  }
});
test("rider sign-in distinguishes HTML service errors from CCOS rejections", async () => {
  status = 403;
  reply = null;
  await assert.rejects(api.signInRider("Rider-X", "fake"), { status: 503 });
  status = 401;
  reply = { ok: false, error: "Wrong login or password." };
  await assert.rejects(api.signInRider("Rider-X", "fake"), {
    status: 401,
    message: /exact CCOS login/,
  });
  status = 429;
  await assert.rejects(api.signInRider("Rider-X", "fake"), { status: 429 });
});
