const test = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

test("the year-round splash restores the original red heart cake and burgundy blend", () => {
  const artwork = ts.transpileModule(
    fs.readFileSync("src/components/ui/BrandSplashArtwork.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const images = [];
  const red = "#660017";
  const context = {
    exports: {},
    require: (name) => {
      if (name.startsWith("../../../assets/")) images.push(name);
      return {
        "react/jsx-runtime": {
          jsx: (_, props) => props,
          jsxs: (_, props) => props,
        },
        "react-native": {
          StyleSheet: { create: (styles) => styles },
          useWindowDimensions: () => ({ width: 390, height: 844 }),
        },
        "expo-image": {},
        "./svg-uri": require("../src/components/ui/svg-uri.ts"),
        "expo-linear-gradient": {},
      }[name];
    },
  };
  vm.runInNewContext(artwork, context);
  const view = context.exports.BrandSplash();
  assert.equal(view.style.backgroundColor, red);
  const [backdrop, cake] = view.children;
  assert.equal(backdrop.colors.join(), "#3E0012,#660017");
  assert.equal(cake.style.top, (844 - 390 * 1.075) * 0.86);
  const [, top, bottom] = cake.children;
  assert.equal(top.colors.join(), "#660017,#66001700");
  assert.equal(bottom.colors.join(), "#66001700,#660017");
  const nativeSplash = require("../app.json").expo.plugins.find(
    (plugin) => plugin[0] === "expo-splash-screen",
  )[1];
  assert.equal(nativeSplash.backgroundColor, backdrop.colors[0]);
  assert.equal(nativeSplash.dark.backgroundColor, backdrop.colors[0]);
  assert.deepEqual(images, [
    "../../../assets/valentine-heart.jpg",
    "../../../assets/cake-city-logo.png",
  ]);
});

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

function mount({ reduceMotion = false, os = "android", hold = false } = {}) {
  const effects = [];
  let ready = false;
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
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "./CakeCityLoader": { CakeCityLoader: "Progress" },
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
    "./BrandSplashArtwork": {},
    "./app-opening": {
      currentOpening: () => (ready ? 1 : 0),
      beginOpening: () => () => {
        ready = true;
      },
    },
  };
  const context = {
    exports: {},
    require: (name) => modules[name],
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {},
  };
  vm.runInNewContext(source, context);
  const view = context.exports.BrandEntrance({ hold });
  view.type(view.props);
  const cleanups = effects.map((fn) => fn());
  return {
    visible: () => visible,
    ready: () => ready,
    timers,
    durations,
    remount: () => context.exports.BrandEntrance(),
    unmount: () => {
      cleanups.forEach((fn) => fn?.());
    },
  };
}

test("cold launch shows the cake even with a ready session and respects reduced motion", () => {
  for (const os of ["android", "ios", "web"]) {
    const ready = mount({ os });
    assert.equal(ready.visible(), true);
    assert.equal(ready.ready(), false);
    assert.equal(ready.timers[0].ms, 1070);
    ready.timers[0].fn();
    assert.deepEqual(ready.durations, [180]);
    assert.equal(ready.visible(), false);
    assert.equal(ready.ready(), true);
    const reduced = mount({ os, reduceMotion: true });
    reduced.timers[0].fn();
    assert.equal(reduced.visible(), true);
    assert.equal(reduced.timers[0].ms + reduced.timers[1].ms, 1250);
    reduced.timers[1].fn();
    assert.deepEqual(reduced.durations, []);
    assert.equal(reduced.visible(), false);
    assert.equal(reduced.ready(), true);
  }
});

test("the welcome stays dismissed on resume and shell remount until a fresh launch", () => {
  for (const os of ["ios", "android"]) {
    const app = mount({ os });
    app.timers[0].fn();
    assert.equal(app.timers[0].ms + app.durations[0], 1250);
    assert.equal(app.remount(), null);
    app.unmount();
    assert.equal(app.remount(), null);
    assert.equal(app.timers.length, 1);
    assert.equal(mount({ os }).visible(), true);
  }
});

test("session restoration holds a single opening but cannot trap users behind it", () => {
  const app = mount({ hold: true });
  app.timers[0].fn();
  assert.equal(app.visible(), true);
  assert.equal(app.ready(), false);
  assert.equal(app.timers[1].ms, 2250);
  app.timers[1].fn();
  assert.equal(app.ready(), true);
  assert.equal(app.remount(), null);
  assert.doesNotMatch(
    fs.readFileSync("src/auth/StaffRouteBoundary.tsx", "utf8"),
    /Connecting to Cake City/,
  );
});
