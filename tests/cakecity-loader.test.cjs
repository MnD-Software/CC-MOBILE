const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function mount(reduced) {
  let cleanup,
    listener,
    starts = 0,
    stops = 0,
    removed = 0;
  const value = {
    setValue() {},
    interpolate() {
      return 0;
    },
  };
  const jsx = (type, props) => ({ type, props });
  const native = {
    View: "View",
    Easing: { linear: (value) => value },
    Animated: {
      View: "AnimatedView",
      Value: function () {
        return value;
      },
      timing: () => ({}),
      sequence: () => ({}),
      loop: () => ({
        start() {
          starts++;
        },
        stop() {
          stops++;
        },
      }),
    },
    AppState: {
      currentState: "active",
      addEventListener(event, fn) {
        listener = fn;
        return {
          remove() {
            removed++;
          },
        };
      },
    },
  };
  const modules = {
    react: {
      useRef: (v) => ({ current: v }),
      useEffect: (fn) => {
        cleanup = fn();
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": native,
    "expo-image": { Image: "Image" },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "@/design/useReducedMotion": { useReducedMotion: () => reduced },
    "@/theme/ThemeProvider": {
      useTheme: () => ({ colors: { brandStrong: "#B80068" } }),
    },
  };
  const context = {
    exports: {},
    require: (name) => {
      assert.ok(name in modules, name);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/components/ui/CakeCityLoader.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  const tree = context.exports.CakeCityLoader({ size: "large" });
  return {
    tree,
    change: (state) => listener(state),
    cleanup: () => cleanup(),
    stats: () => ({ starts, stops, removed }),
  };
}
test("Cake City loader pauses in background, restarts on return and disposes its animation", () => {
  const c = mount(false);
  assert.equal(c.tree.props.accessibilityRole, "progressbar");
  assert.equal(c.tree.props.accessibilityState.busy, true);
  assert.equal(c.stats().starts, 1);
  c.change("background");
  assert.equal(c.stats().stops, 1);
  assert.equal(c.stats().starts, 1);
  c.change("active");
  assert.equal(c.stats().starts, 2);
  c.cleanup();
  assert.equal(c.stats().removed, 1);
  assert.ok(c.stats().stops >= 2);
});
test("Cake City loader remains still for reduced motion", () => {
  const c = mount(true);
  c.change("active");
  assert.equal(c.stats().starts, 0);
  c.cleanup();
});

test("the loader uses two pink and two blue dots", () => {
  const c = mount(false);
  const dots = c.tree.props.children.props.children;
  assert.equal(dots.length, 4);
  assert.equal(
    dots.map((dot) => dot.props.style.backgroundColor).join(","),
    "#DF147C,#2086D9,#DF147C,#2086D9",
  );
  c.cleanup();
});
test("loading stays centered until the last visible page request finishes", () => {
  let pending = [],
    show,
    focused = true,
    timer,
    cleanup;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      createContext: () => ({ Provider: "Provider" }),
      useState: () => [
        pending,
        (update) => {
          pending = update(pending);
        },
      ],
      useCallback: (fn) => fn,
      useContext: () => show,
      useEffect: (fn) => {
        cleanup = fn();
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", StyleSheet: { absoluteFill: "full" } },
    "./CakeCityLoader": { CakeCityLoader: "Loader" },
    "@/design/useScreenActive": { useScreenActive: () => focused },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
  };
  const context = {
    exports: {},
    require: (name) => modules[name],
    setTimeout: (fn) => (timer = fn),
    clearTimeout: (fn) => {
      if (timer === fn) timer = undefined;
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/components/ui/LoadingBar.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  const { LoadingLayer, LoadingBar } = context.exports;
  const layer = () => LoadingLayer({ children: "page" }).props;
  show = layer().value;
  LoadingBar({ label: "Quick lookup" });
  cleanup();
  assert.equal(timer, undefined);
  assert.equal(layer().children[1], null);
  LoadingBar({ label: "Deliveries" });
  timer();
  const done = cleanup;
  const finish = show("Orders");
  const overlay = layer().children[1].props;
  assert.equal(overlay.style[0], "full");
  assert.equal(overlay.style[1].alignItems, "center");
  assert.equal(overlay.style[1].justifyContent, "center");
  assert.equal(overlay.pointerEvents, "none");
  assert.equal(overlay.children.type, "Loader");
  assert.equal(overlay.style[1].backgroundColor, undefined);
  assert.equal(overlay.children.props.accessibilityLabel, "Orders");
  finish();
  assert.equal(
    layer().children[1].props.children.props.accessibilityLabel,
    "Deliveries",
  );
  done();
  assert.equal(layer().children[1], null);
  focused = false;
  LoadingBar({ label: "Hidden" });
  assert.equal(timer, undefined);
});
