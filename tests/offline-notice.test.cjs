require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  connectivityState,
  reportConnectivitySignal,
  reportNetworkFailure,
  subscribeToConnectivity,
} = require("../src/platform/connectivity.ts");

test("a cached response or failed API request cannot announce an offline phone", () => {
  const changes = [];
  const stop = subscribeToConnectivity(() => changes.push(connectivityState()));
  try {
    reportNetworkFailure();
    assert.equal(connectivityState(), "unknown");
    reportConnectivitySignal("online");
    reportNetworkFailure();
    assert.equal(connectivityState(), "online");
    reportConnectivitySignal("offline");
    reportNetworkFailure();
    reportConnectivitySignal("online");
    assert.deepEqual(changes, ["online", "offline", "online"]);
  } finally {
    stop();
    reportConnectivitySignal("unknown");
  }
});
