const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const { test } = require("node:test");
const assert = require("node:assert/strict");

function load(file, mocks) {
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const context = {
    exports: {},
    require: (name) => {
      if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`);
      return mocks[name];
    },
  };
  vm.runInNewContext(source, context);
  return context.exports;
}

test("notification routing rejects unsupported and inherited object names", () => {
  const { notificationRoute } = load("src/native/notifications.ts", {
    "react-native": {},
    "./notification-runtime": {},
    expo: {},
    "expo-constants": {},
    "@/api/client": {},
    "@/auth/secure-storage": {},
  });
  for (const url of [
    "__proto__",
    "constructor",
    "toString",
    "https://example.com",
    "/missing",
    "/notifications",
  ])
    assert.equal(notificationRoute({ url }), null);
  assert.equal(notificationRoute({ url: "/account/moments" }), "/moments");
  assert.equal(
    notificationRoute({ reference: "APP-TEST-123" }).params.reference,
    "APP-TEST-123",
  );
  assert.equal(notificationRoute({ workspace: "rider" }), "/rider");
  assert.equal(notificationRoute({ reference: "APP-../private" }), null);
});

test("the app exposes updates in-app without an inbox, device registration or permission prompt", () => {
  assert.equal(fs.existsSync("app/notifications.tsx"), false);
  for (const file of [
    "app/_layout.tsx",
    "src/components/storefront/HeaderActions.tsx",
    "src/features/account/AccountScreen.tsx",
    "src/features/commerce/AppOrdersScreen.tsx",
    "src/features/commerce/OrdersHistoryScreen.tsx",
    "src/features/logistics/OdooRiderScreen.tsx",
    "src/native/celebration-reminders.tsx",
    "src/native/notifications.ts",
  ]) {
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /["']\/notifications["']|PushRegistration|getExpoPushTokenAsync|requestPermissionsAsync\(|\.scheduleNotificationAsync\(/,
      file,
    );
  }
});
