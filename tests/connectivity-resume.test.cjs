require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const store = require("../src/platform/connectivity.ts");
const offline = { isConnected: false, isInternetReachable: false };
const online = { isConnected: true, isInternetReachable: true };

function phone(t) {
  let signal,
    change,
    timer,
    current = online,
    reads = 0;
  store.reportConnectivitySignal("unknown");
  const modules = {
    "./connectivity": store,
    "react-native": {
      AppState: {
        currentState: "active",
        addEventListener(_, callback) {
          change = callback;
          return {
            remove() {
              change = undefined;
            },
          };
        },
      },
    },
    "@react-native-community/netinfo": {
      __esModule: true,
      default: {
        addEventListener(callback) {
          signal = callback;
          return () => {
            signal = undefined;
          };
        },
        async refresh() {
          reads++;
          const result = await current;
          signal?.(result);
          return result;
        },
      },
    },
  };
  const context = {
    exports: {},
    require: (id) => modules[id],
    setTimeout(fn, ms) {
      assert.ok(ms > 0 && ms <= 3000);
      timer = fn;
      return 1;
    },
    clearTimeout() {
      timer = undefined;
    },
  };
  const code = ts.transpileModule(
    fs.readFileSync("src/platform/connectivity-observer.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(code, context);
  const stop = context.exports.observeNativeConnectivity();
  t.after(() => {
    stop();
    assert.equal(timer, undefined);
    assert.equal(change, undefined);
    assert.equal(signal, undefined);
    store.reportConnectivitySignal("unknown");
  });
  signal(online);
  return {
    signal,
    change,
    reads: () => reads,
    network(value) {
      current = value;
    },
    async confirm() {
      const run = timer;
      timer = undefined;
      await run?.();
    },
  };
}

test("a locked phone ignores a transient disconnect and checks again when awake", async (t) => {
  const p = phone(t);
  const states = [];
  t.after(
    store.subscribeToConnectivity(() => states.push(store.connectivityState())),
  );
  p.change("background");
  p.signal(offline);
  p.network(offline);
  p.change("active");
  await new Promise(setImmediate);
  assert.equal(p.reads(), 1);
  p.network(online);
  await p.confirm();
  assert.equal(p.reads(), 2);
  assert.equal(store.connectivityState(), "online");
  assert.ok(!states.includes("offline"));
});

test("an actual disconnection is reported once and clears on reconnect", async (t) => {
  const p = phone(t);
  p.network(offline);
  p.signal(offline);
  p.signal(offline);
  assert.notEqual(store.connectivityState(), "offline");
  await p.confirm();
  assert.equal(store.connectivityState(), "offline");
  await p.confirm();
  assert.equal(p.reads(), 1);
  p.signal(online);
  assert.equal(store.connectivityState(), "online");
});

test("a successful API reply or another sleep cancels delayed offline warnings", async (t) => {
  const p = phone(t);
  p.network(offline);
  p.signal(offline);
  store.reportNetworkSuccess();
  await p.confirm();
  assert.equal(store.connectivityState(), "online");
  p.signal(offline);
  p.change("inactive");
  await p.confirm();
  assert.equal(p.reads(), 0);
  assert.notEqual(store.connectivityState(), "offline");
});
