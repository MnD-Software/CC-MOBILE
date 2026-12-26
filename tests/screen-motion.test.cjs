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

test("native screen and shell agree on contrast at launch, on navigation and after theme changes", () => {
  const config = require("../app.json").expo;
  assert.equal(
    config.ios.infoPlist.UIViewControllerBasedStatusBarAppearance,
    true,
  );
  for (const [OS, expoGo] of [
    ["ios", false],
    ["ios", true],
    ["android", true],
  ]) {
    let opening = 0,
      isDark = false,
      path = "/",
      onState,
      nativeStyle;
    const theme = {
      useTheme: () => ({
        isDark,
        colors: { background: isDark ? "#121214" : "#F8F9FB" },
      }),
    };
    const status = load(
      "src/components/ui/SystemStatusBar.tsx",
      {
        react: { useEffect: (fn) => fn() },
        "react/jsx-runtime": { jsx: (_, props) => props },
        "react-native": {
          Platform: { OS },
          AppState: {
            addEventListener: (event, listener) => {
              assert.equal(event, "change");
              onState = listener;
              return { remove() {} };
            },
          },
        },
        "expo-router": { usePathname: () => path },
        "expo-status-bar": {
          StatusBar: {
            setStyle: (value) => {
              nativeStyle = value;
            },
          },
        },
        "@/theme/ThemeProvider": theme,
        "./app-opening": { useAppOpening: () => opening },
      },
      { requestAnimationFrame: (fn) => fn() },
    );
    // Render the actual navigator options. A shell-only assertion missed
    // the white-on-white icons when the iOS controller took over.
    const layout = fs.readFileSync("app/_layout.tsx", "utf8");
    const stack = ts
      .createSourceFile(
        "_layout.tsx",
        layout,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      )
      .statements.find(
        (node) =>
          ts.isFunctionDeclaration(node) && node.name?.text === "AppStack",
      );
    const context = {
      exports: {},
      isRunningInExpoGo: () => expoGo,
      Platform: { OS },
      ...theme,
      ...status,
      Stack: { Screen: "Screen" },
      require: () => ({ jsx: (_, props) => props, jsxs: (_, props) => props }),
    };
    vm.runInNewContext(
      ts.transpileModule(stack.getText(), {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
      context,
    );
    const check = (expected) => {
      const bar = status.SystemStatusBar();
      assert.equal(bar.hidden, false);
      assert.equal(bar.style, expected);
      const options = context.AppStack().screenOptions;
      assert.equal(
        options.contentStyle.backgroundColor,
        theme.useTheme().colors.background,
      );
      if (OS === "ios" && !expoGo) {
        assert.equal(options.statusBarStyle, expected);
        assert.equal(options.statusBarHidden, false);
        assert.equal(options.statusBarAnimation, "none");
        assert.equal(nativeStyle, undefined);
      } else {
        assert.equal(
          Object.keys(options).some((key) => key.startsWith("statusBar")),
          false,
        );
        assert.equal(nativeStyle, OS === "android" ? expected : undefined);
      }
    };
    check("light");
    opening = 1;
    for (path of [
      "/",
      "/shop",
      "/cart",
      "/orders",
      "/account",
      "/sign-in",
      "/rider",
    ])
      check("dark");
    path = "/splash-preview";
    check("light");
    path = "/";
    check("dark");
    isDark = true;
    check("light");
    isDark = false;
    check("dark");
    if (OS === "android") {
      onState("background");
      nativeStyle = "light";
      onState("active");
      assert.equal(nativeStyle, "dark");
    }
  }
});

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
      "react-native-safe-area-context": {
        useSafeAreaInsets: () => ({ top: 59 }),
      },
      "./authArtwork": { authArtwork: (asset) => asset },
    },
  );
  for (const mode of ["login", "register"]) {
    const [collage, , protection] = SignatureBackdrop({ mode }).props.children;
    assert.equal(protection.props.style.height, 89);
    assert.ok(protection.props.colors[0].endsWith("F5"));
    const rows = collage.props.children;
    const [first, second] = rows.map(
      (row) => row.props.style.transform[0].translateX,
    );
    assert.ok(first[1] > 0);
    assert.equal(first[1], -second[1]);
    const tiles = rows[0].props.children;
    const cycleWidth =
      3 * (tiles[0].props.style.width + rows[0].props.style.gap);
    assert.equal(first[1] - first[0], cycleWidth);
    assert.equal(tiles[0].props.source, tiles[3].props.source);
    assert.equal(tiles[1].props.source, tiles[4].props.source);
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
        assert.equal(delay, expectedDelay);
        advance = fn;
        return 1;
      },
      clearInterval() {
        advance = null;
      },
    },
  );
  let expectedDelay = 2000;
  CakeSearchHint({ products: [] });
  advance();
  assert.equal(selected, 1);
  cleanup();
  expectedDelay = 3500;
  CakeSearchHint({ products: [], intervalMs: expectedDelay });
  cleanup();
  active = false;
  CakeSearchHint({ products: [] });
  assert.equal(advance, null);
});
