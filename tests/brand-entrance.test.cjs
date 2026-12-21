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
        "expo-status-bar": {},
      }[name];
    },
  };
  vm.runInNewContext(artwork, context);
  const view = context.exports.BrandSplash();
  assert.equal(view.style.backgroundColor, red);
  const [, backdrop, cake] = view.children;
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

function mount({ reduceMotion = false, os = "android" } = {}) {
  const effects = [];
  let ready = false;
  const durations = [];
  const timers = [];
  let visible,
    listener,
    opening,
    removed = false;
  const modules = {
    react: {
      useEffect: (fn) => effects.push(fn),
      useRef: (value) => ({ current: value }),
      useState: (value) => {
        if (typeof value === "number") {
          opening = value;
          return [
            value,
            (update) => {
              opening = update(opening);
            },
          ];
        }
        visible = value;
        return [
          value,
          (next) => {
            visible = next;
          },
        ];
      },
    },
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
    "react-native": {
      Platform: { OS: os },
      AppState: {
        currentState: "active",
        addEventListener: (event, fn) => {
          assert.equal(event, "change");
          listener = fn;
          return {
            remove() {
              removed = true;
            },
          };
        },
      },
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
  const view = context.exports.BrandEntrance();
  view.type(view.props);
  const cleanups = effects.map((fn) => fn());
  return {
    visible: () => visible,
    ready: () => ready,
    timers,
    durations,
    listener,
    opening: () => opening,
    unmount: () => {
      cleanups.forEach((fn) => fn?.());
      return removed;
    },
  };
}

test("cold launch shows the cake even with a ready session and respects reduced motion", () => {
  for (const os of ["android", "ios", "web"]) {
    const ready = mount({ os });
    assert.equal(ready.visible(), true);
    assert.equal(ready.ready(), false);
    assert.equal(ready.timers[0].ms, 4320);
    ready.timers[0].fn();
    assert.deepEqual(ready.durations, [180]);
    assert.equal(ready.visible(), false);
    assert.equal(ready.ready(), true);
    const reduced = mount({ os, reduceMotion: true });
    reduced.timers[0].fn();
    assert.equal(reduced.visible(), true);
    assert.equal(reduced.timers[0].ms + reduced.timers[1].ms, 4500);
    reduced.timers[1].fn();
    assert.deepEqual(reduced.durations, []);
    assert.equal(reduced.visible(), false);
    assert.equal(reduced.ready(), true);
  }
});

test("only an actual background cycle replays the 4.5 second welcome", () => {
  for (const os of ["ios", "android"]) {
    const app = mount({ os });
    app.timers[0].fn();
    assert.equal(app.timers[0].ms + app.durations[0], 4500);
    for (const state of ["inactive", "active", "active"]) app.listener(state);
    assert.equal(app.opening(), 1);
    for (const state of ["background", "inactive", "active", "active"])
      app.listener(state);
    assert.equal(app.opening(), 2);
    app.listener("background");
    app.listener("active");
    assert.equal(app.opening(), 3);
    assert.equal(app.unmount(), true);
  }
  assert.equal(mount({ os: "web" }).listener, undefined);
});
