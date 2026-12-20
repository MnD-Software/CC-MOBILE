const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const source = ts.transpileModule(
  fs.readFileSync("src/components/ui/BrandEntrance.tsx", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;

function mount({
  restoring = false,
  reduceMotion = false,
  os = "android",
} = {}) {
  const effects = [];
  const durations = [];
  const timers = [];
  let visible;
  const modules = {
    react: {
      useEffect: (fn) => effects.push(fn),
      useRef: (value) => ({ current: value }),
      useState: (value) => {
        visible = value;
        return [
          value,
          (next) => {
            visible = next;
          },
        ];
      },
    },
    "react/jsx-runtime": { jsx: () => null },
    "react-native": {
      Platform: { OS: os },
      StyleSheet: {},
      Animated: {
        Value: class {
          interpolate() {}
        },
        timing: (_, options) => ({
          start: (finish) => {
            durations.push(options.duration);
            finish({ finished: true });
          },
          stop() {},
        }),
      },
    },
    "expo-splash-screen": { setOptions() {} },
    "@/design": {
      useMotionAccessibilityPreference: () => ({
        isResolved: true,
        reduceMotion,
      }),
    },
    "@/auth/AuthProvider": { useAuth: () => ({ restoring }) },
    "./BrandSplashArtwork": {},
  };
  const context = {
    exports: {},
    require: (name) => modules[name],
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {},
  };
  vm.runInNewContext(source, context);
  context.exports.BrandEntrance();
  effects.forEach((fn) => fn());
  return { visible: () => visible, timers, durations };
}

test("ready sessions dismiss the welcome without a minimum launch delay", () => {
  for (const os of ["android", "ios"]) {
    const ready = mount({ os });
    assert.deepEqual(ready.durations, [200]);
    assert.equal(ready.visible(), false);
    const reduced = mount({ os, reduceMotion: true });
    assert.deepEqual(reduced.durations, []);
    assert.equal(reduced.visible(), false);
  }
  assert.equal(mount({ os: "web" }).visible(), false);
});

test("slow restoration hands off to the protected connection screen promptly", () => {
  const slow = mount({ restoring: true });
  assert.equal(slow.visible(), true);
  assert.equal(slow.timers.length, 1);
  assert.ok(slow.timers[0].ms <= 1200);
  slow.timers[0].fn();
  assert.equal(slow.visible(), false);
});
