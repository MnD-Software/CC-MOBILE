require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const load = Module._load;
const events = [];
Module._load = function (id, ...args) {
  if (id === "@/api/client")
    return {
      api: {
        post: async (path, data) => {
          events.push([
            "register",
            data.activity_id,
            data.reference,
            data.push_token,
          ]);
          return { enabled: true };
        },
        delete: async (path) => {
          events.push(["remove", path]);
        },
      },
    };
  if (id === "@/auth/secure-storage")
    return { getStorageItem: async () => "test" };
  return load.call(this, id, ...args);
};
const { bindActivity } = require("../src/native/activity-registration.ts");
Module._load = load;
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("a local-only activity makes no request, rotated tokens replace the old registration and cleanup runs once", async () => {
  let receive;
  let removed = 0;
  const instance = {
    getId: () => "id",
    getPushToken: async () => null,
    addPushTokenListener: (fn) => {
      receive = fn;
      return {
        remove() {
          removed++;
        },
      };
    },
  };
  const binding = bindActivity(instance, "APP-123");
  await tick();
  receive({ activityId: "different", pushToken: "other" });
  assert.deepEqual(events, []);
  for (const pushToken of ["first", "first", "second"]) {
    receive({ activityId: "id", pushToken });
    await tick();
  }
  binding.stop();
  binding.stop();
  receive({ activityId: "id", pushToken: "late" });
  await tick();
  assert.equal(removed, 1);
  assert.deepEqual(events, [
    ["register", "id", "APP-123", "first"],
    ["register", "id", "APP-123", "second"],
    ["remove", "/v1/account/live-activities/id"],
  ]);
});
