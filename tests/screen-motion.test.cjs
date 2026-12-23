const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function load(file, modules, globals = {}) {
  const script = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const context = {
    exports: {},
    require: (id) => modules[id] ?? {},
    ...globals,
  };
  vm.runInNewContext(script, context);
  return context.exports;
}

test("battery saver does not disable app motion, accessibility changes still take effect", async () => {
  let change,
    release,
    removed = false;
  const motion = load("src/design/useReducedMotion.ts", {
    react: {
      useSyncExternalStore(subscribe, snapshot) {
        release ??= subscribe(() => {});
        return snapshot();
      },
    },
    "react-native": {
      Platform: { OS: "ios" },
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => false,
        addEventListener(_, handler) {
          change = handler;
          return {
            remove() {
              removed = true;
            },
          };
        },
      },
    },
    "expo-battery": {
      addLowPowerModeListener: () => ({ remove() {} }),
      isLowPowerModeEnabledAsync: async () => true,
    },
  });
  assert.equal(motion.useMotionAccessibilityPreference().isResolved, false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(motion.useReducedMotion(), false);
  change(true);
  assert.equal(motion.useReducedMotion(), true);
  change(false);
  assert.equal(motion.useReducedMotion(), false);
  release();
  assert.equal(removed, true);
});

test("both account backdrops start moving immediately and opposite rows join without a jump", () => {
  let active = true,
    cleanup,
    starts = 0,
    stops = 0;
  const jsx = (type, props) =>
    typeof type === "function" ? type(props) : { type, props };
  const Animated = {
    View: "row",
    Value: class {
      setValue() {}
      interpolate(cfg) {
        return cfg.outputRange;
      }
    },
    multiply: (values, factor) => values.map((value) => value * factor),
    timing: (_, cfg) => cfg,
    loop: (cfg) => ({
      start() {
        starts++;
        assert.ok(cfg.useNativeDriver);
      },
      stop() {
        stops++;
      },
    }),
  };
  const { SignatureBackdrop } = load(
    "src/features/auth/SignatureBackdrop.tsx",
    {
      react: {
        memo: (fn) => fn,
        useEffect: (fn) => {
          cleanup = fn();
        },
        useRef: (current) => ({ current }),
      },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        Animated,
        StyleSheet: {},
        View: "box",
        Platform: { OS: "ios" },
        Easing: {},
        useWindowDimensions: () => ({ width: 390, height: 844 }),
      },
      "@/theme/ThemeProvider": { useTheme: () => ({ isDark: false }) },
      "@/design/useReducedMotion": { useReducedMotion: () => false },
      "@/design/useScreenActive": { useScreenActive: () => active },
      "./authArtwork": { authArtwork: (asset) => asset },
    },
  );
  for (const mode of ["login", "register"]) {
    const rows = SignatureBackdrop({ mode }).props.children[0].props.children;
    const [first, second] = rows.map(
      (row) => row.props.style.transform[0].translateX,
    );
    assert.ok(first[1] > 0);
    assert.equal(first[1], -second[1]);
    assert.ok(Math.abs(first[0] - first.at(-1)) < 1e-6);
    cleanup();
  }
  active = false;
  SignatureBackdrop({ mode: "login" });
  assert.equal(starts, 2);
  assert.equal(stops, 2);
});

test("search rotates suggestions after two seconds and clears its timer on blur", () => {
  let advance,
    cleanup,
    selected = 0,
    active = true;
  const jsx = (type, props) => ({ type, props });
  const { CakeSearchHint } = load(
    "src/features/commerce/CakeSearchHint.tsx",
    {
      react: {
        useEffect: (fn) => {
          cleanup = fn();
        },
        useMemo: (fn) => fn(),
        useState: () => [
          selected,
          (fn) => {
            selected = fn(selected);
          },
        ],
        useRef: (current) => ({ current }),
      },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        Animated: {
          Value: class {
            interpolate() {}
            setValue() {}
            stopAnimation() {}
          },
          multiply() {},
          timing: () => ({ start: (done) => done?.({ finished: true }) }),
        },
        StyleSheet: {},
        Platform: { OS: "android" },
        Easing: { out: (x) => x },
      },
      "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
      "@/design/useReducedMotion": { useReducedMotion: () => false },
      "@/design/useScreenActive": { useScreenActive: () => active },
      "./home-catalogue": {
        cakeSearchIdeas: () => [{ name: "Vanilla" }, { name: "Lotus" }],
      },
    },
    {
      setInterval(fn, delay) {
        assert.equal(delay, 2000);
        advance = fn;
        return 1;
      },
      clearInterval() {
        advance = null;
      },
    },
  );
  CakeSearchHint({ products: [] });
  advance();
  assert.equal(selected, 1);
  cleanup();
  active = false;
  CakeSearchHint({ products: [] });
  assert.equal(advance, null);
});
