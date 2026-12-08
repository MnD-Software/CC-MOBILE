const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

const source = ts.transpileModule(
  fs.readFileSync("src/native/expo-go-reload.ts", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
function runtime({
  dev = true,
  platform = "ios",
  go = true,
  reload,
  settings,
} = {}) {
  let nativeReloads = 0,
    expoReloads = 0;
  const warnings = [];
  const DevSettings = settings ?? {
    reload() {
      nativeReloads++;
    },
  };
  const original = DevSettings.reload;
  const context = {
    exports: {},
    __DEV__: dev,
    console: { warn: (...args) => warnings.push(args) },
    require(name) {
      if (name === "react-native")
        return { Platform: { OS: platform }, DevSettings };
      if (name === "expo")
        return {
          isRunningInExpoGo: () => go,
          reloadAppAsync:
            reload ??
            (async () => {
              expoReloads++;
            }),
        };
      throw Error(name);
    },
  };
  vm.runInNewContext(source, context);
  return {
    context,
    install: context.exports.installExpoGoReloadGuard,
    DevSettings,
    original,
    warnings,
    counts: () => ({ nativeReloads, expoReloads }),
  };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("iPhone Expo Go refresh uses one Expo kernel reload, including repeated installs", async () => {
  const app = runtime();
  assert.equal(app.install(), true);
  const installed = app.DevSettings.reload;
  assert.equal(app.install(), true);
  assert.equal(app.DevSettings.reload, installed);
  app.DevSettings.reload();
  app.DevSettings.reload();
  await settle();
  assert.deepEqual(app.counts(), { nativeReloads: 0, expoReloads: 1 });
});

test("Metro's actual native location.reload reaches the Expo kernel safeguard", async () => {
  const app = runtime();
  app.install();
  Object.assign(app.context, {
    URL,
    process: { env: { NODE_ENV: "development" } },
  });
  app.context.global = app.context;
  app.context.window = app.context;
  const locationSource = fs.readFileSync(
    "node_modules/@expo/metro-runtime/src/location/Location.native.ts",
    "utf8",
  );
  vm.runInNewContext(
    ts.transpileModule(locationSource, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    app.context,
  );
  app.context.exports.install();
  app.context.exports.setLocationHref("https://preview.example.com");
  app.context.location.reload();
  await settle();
  assert.deepEqual(app.counts(), { nativeReloads: 0, expoReloads: 1 });
});
test("Android, web, development clients and release builds keep their original reload", () => {
  for (const options of [
    { platform: "android" },
    { platform: "web" },
    { go: false },
    { dev: false },
  ]) {
    const app = runtime(options);
    assert.equal(app.install(), false);
    assert.equal(app.DevSettings.reload, app.original);
    app.DevSettings.reload();
    assert.deepEqual(app.counts(), { nativeReloads: 1, expoReloads: 0 });
  }
});
test("failed kernel reload stays recoverable without invoking the broken native path", async () => {
  let attempts = 0;
  const app = runtime({
    reload: async () => {
      attempts++;
      throw Error("unavailable");
    },
  });
  app.install();
  app.DevSettings.reload();
  await settle();
  assert.equal(app.warnings.length, 1);
  assert.equal(app.counts().nativeReloads, 0);
  app.DevSettings.reload();
  await settle();
  assert.equal(attempts, 2);
});
test("read-only future development settings are preserved", () => {
  const settings = Object.freeze({ reload() {} });
  const app = runtime({ settings });
  assert.equal(app.install(), false);
  assert.equal(app.DevSettings.reload, app.original);
});
