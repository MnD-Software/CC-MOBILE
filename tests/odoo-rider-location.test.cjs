const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("offline Odoo GPS preserves fix time, drains oldest first in bounded batches and stops on terminal rejection", async () => {
  const storage = new Map();
  const batches = [];
  let callback;
  let running = false;
  let offline = true;
  let terminal = false;
  let expoGo = false;
  let permissionRequests = 0;
  let permissionError = null;
  let backgroundRequests = 0;
  let watchCallback;
  let watchRemoved = false;
  const platform = { OS: "android" };
  class RiderApiError extends Error {
    constructor(status) {
      super("Synthetic provider error");
      this.status = status;
    }
  }
  const mocks = {
    "react-native": { Platform: platform },
    expo: { isRunningInExpoGo: () => expoGo },
    "expo-task-manager": {
      isAvailableAsync: async () => true,
      isTaskDefined: () => false,
      defineTask: (_, fn) => {
        callback = fn;
      },
    },
    "expo-location": {
      Accuracy: { High: 1 },
      requestForegroundPermissionsAsync: async () => {
        permissionRequests++;
        if (permissionError) throw permissionError;
        return { granted: true };
      },
      requestBackgroundPermissionsAsync: async () => {
        backgroundRequests++;
        return { granted: true };
      },
      watchPositionAsync: async (_, fn) => {
        watchCallback = fn;
        return {
          remove: () => {
            watchRemoved = true;
          },
        };
      },
      hasServicesEnabledAsync: async () => true,
      hasStartedLocationUpdatesAsync: async () => running,
      startLocationUpdatesAsync: async () => {
        running = true;
      },
      stopLocationUpdatesAsync: async () => {
        running = false;
      },
    },
    "@react-native-async-storage/async-storage": {
      __esModule: true,
      default: {
        getItem: async (key) => storage.get(key) ?? null,
        setItem: async (key, value) => storage.set(key, value),
        removeItem: async (key) => storage.delete(key),
        multiRemove: async (keys) => keys.forEach((key) => storage.delete(key)),
      },
    },
    "@/features/logistics/odoo-rider-api": {
      riderQueueKey: (kind, id) => "cakecity.odoo-" + kind + ".ccos." + id,
      RiderApiError,
      riderSession: async () => ({ id: "synthetic-session-owner" }),
      riderRequest: async (path, body) => {
        if (terminal) throw new RiderApiError(400);
        if (offline) throw new Error("Offline");
        batches.push(body.points);
        return { ok: true };
      },
    },
  };
  const source = ts.transpileModule(
    fs.readFileSync("src/native/odoo-rider-location.ts", "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const context = {
    __DEV__: true,
    exports: {},
    require: (name) => {
      if (!(name in mocks)) throw new Error(name);
      return mocks[name];
    },
  };
  vm.runInNewContext(source, context);
  const api = context.exports;
  expoGo = true;
  await api.startOdooLocation(412, 30);
  assert.equal(permissionRequests, 1);
  assert.equal(backgroundRequests, 0);
  assert.equal(running, false);
  assert.equal(api.odooForegroundPreview(), true);
  assert.ok(watchCallback);
  const previewFix = {
    timestamp: 1796889600000,
    coords: { latitude: -1.2, longitude: 36.8, accuracy: 5, speed: 0 },
  };
  watchCallback(previewFix);
  await api.flushOdooLocations(412).catch(() => undefined);
  assert.equal(
    JSON.parse(storage.get("cakecity.odoo-gps.ccos.412"))[0].ts,
    previewFix.timestamp,
  );
  await api.stopOdooLocation();
  assert.equal(watchRemoved, true);
  await api.clearOdooTripData(412);
  assert.equal(storage.size, 0);
  assert.equal(batches.length, 0);
  context.__DEV__ = false;
  await assert.rejects(api.prepareOdooLocation(), /Expo Go supports sign-in/);
  context.__DEV__ = true;
  expoGo = false;
  platform.OS = "ios";
  permissionError = new Error(
    "NSLocationWhenInUseUsageDescription is missing in Info.plist",
  );
  await assert.rejects(
    api.prepareOdooLocation(),
    /Location permissions are missing from this app build/,
  );
  assert.equal(storage.size, 0);
  permissionError = null;
  platform.OS = "android";
  await api.startOdooLocation(412, 30);
  assert.equal(running, true);
  await api.stopOdooLocation(999);
  assert.equal(
    running,
    true,
    "Opening a different completed trip must not stop the route in progress",
  );
  const locations = Array.from({ length: 505 }, (_, i) => ({
    timestamp: 1796889600000 + (505 - i) * 30000,
    coords: { latitude: -1.2, longitude: 36.8, accuracy: null, speed: null },
  }));
  await callback({ data: { locations } });
  assert.equal(
    JSON.parse(storage.get("cakecity.odoo-gps.ccos.412")).length,
    505,
  );
  offline = false;
  await api.flushOdooLocations(412);
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [500, 5],
  );
  assert.ok(batches[0][0].ts < batches[1][0].ts);
  assert.equal(Object.hasOwn(batches[0][0], "accuracy"), false);
  assert.equal(storage.get("cakecity.odoo-gps.ccos.412"), "[]");
  terminal = true;
  await callback({ data: { locations: [locations[0]] } });
  assert.equal(running, false);
  assert.equal(storage.has("cakecity.odoo-active-trip"), false);
  await api.clearOdooTripData(412);
  assert.equal(storage.has("cakecity.odoo-gps.ccos.412"), false);
});
