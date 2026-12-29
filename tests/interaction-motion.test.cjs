require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const web = require("react-native-web");
const { renderToStaticMarkup } = require("react-dom/server");
const { menuPlacement } = require("../src/components/ui/menu-placement.ts");

const safe = { top: 48, bottom: 34, left: 0, right: 0 };
test("anchored menus fit above or below the tap, inside the safe area", () => {
  assert.equal(menuPlacement(390, 844, safe, 380, { x: 360, y: 210 }).top, 238);
  assert.equal(menuPlacement(390, 844, safe, 380, { x: 360, y: 710 }).top, 302);
  for (const x of [1, 190, 389]) {
    for (const y of [1, 400, 843]) {
      const menu = menuPlacement(390, 844, safe, 900, { x, y });
      assert.ok(menu.left >= 12 && menu.left + menu.width <= 378);
      assert.ok(menu.top >= safe.top + 12);
      assert.ok(menu.top + menu.maxHeight <= 844 - safe.bottom - 12);
    }
  }
});
test("shop sheets travel their own height from below with no lateral drift or zoom", () => {
  const code = ts.transpileModule(
    fs.readFileSync("src/components/ui/BottomSheet.tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  for (const reduced of [false, true]) {
    let height = 0,
      present = false,
      timing;
    const modules = {
      react: {
        createContext: () => ({ Provider: "Provider" }),
        useContext: () => 0,
        useRef: (current) => ({ current }),
        useEffect: (effect) => effect(),
        useState: (value) =>
          typeof value === "number"
            ? [
                height,
                (h) => {
                  height = h;
                },
              ]
            : [
                present,
                (next) => {
                  present = next;
                },
              ],
      },
      "react/jsx-runtime": require("react/jsx-runtime"),
      "react-native": {
        ...web,
        Platform: { OS: "ios" },
        useWindowDimensions: () => ({ width: 430, height: 932 }),
        Animated: {
          View: "panel",
          Value: class {
            interpolate({ outputRange }) {
              return [...outputRange];
            }
          },
          timing: (_, config) => {
            timing = config;
            return { start() {}, stop() {} };
          },
        },
      },
      "react-native-safe-area-context": { useSafeAreaInsets: () => safe },
      "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
      "@/design/useReducedMotion": {
        useMotionAccessibilityPreference: () => ({
          isResolved: true,
          reduceMotion: reduced,
        }),
      },
      "./TypingScrollView": { TypingScrollView: "ScrollView" },
      "./DismissButton": { DismissButton: "DismissButton" },
      "./Typography": { Text: "Text" },
      "@expo/vector-icons/Ionicons": { default: "Icon" },
    };
    const context = { exports: {}, require: (id) => modules[id] };
    vm.runInNewContext(code, context);
    const render = (visible) =>
      context.exports.BottomSheet({
        visible,
        slideFromBottom: true,
        title: "Sort cakes",
      }).props.children.props.children.props.children[2].props;
    const initial = render(true);
    const close = initial.children[1].props.children[1];
    assert.equal(close.type, "DismissButton");
    assert.equal(close.props.label, "Dismiss Sort cakes");
    assert.equal(initial.style.opacity, 0);
    assert.equal(timing, undefined);
    initial.onLayout({ nativeEvent: { layout: { height: 385 } } });
    const { transform } = render(true).style;
    assert.deepEqual(transform[0].translateX, [0, 0]);
    assert.deepEqual(transform[1].translateY, [reduced ? 0 : 385, 0]);
    assert.deepEqual(transform[2].scale, [1, 1]);
    assert.equal(timing.toValue, 1);
    assert.equal(timing.duration, reduced ? 0 : 280);
    const closing = render(false);
    assert.deepEqual(closing.style.transform[1].translateY, [
      reduced ? 0 : 385,
      0,
    ]);
    assert.equal(closing.pointerEvents, "none");
    assert.equal(timing.toValue, 0);
    assert.equal(timing.duration, reduced ? 0 : 190);
    assert.equal(closing.style.opacity, 1);
  }
});
test("short screens, narrow screens and keyboard activation use the sheet", () => {
  assert.equal(menuPlacement(320, 700, safe, 300, { x: 80, y: 220 }), null);
  assert.equal(menuPlacement(800, 390, safe, 300, { x: 80, y: 220 }), null);
  assert.equal(menuPlacement(390, 844, safe, 300), null);
});

function renderModule(name, reduced) {
  const source = ts.transpileModule(
    fs.readFileSync("src/components/ui/" + name + ".tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const context = {
    exports: {},
    require(id) {
      if (id === "react-native") return web;
      if (id === "@/design/device-tier") return { useDeviceTier: () => "full" };
      if (id === "@/design/useReducedMotion")
        return { useReducedMotion: () => reduced };
      if (id === "./CakeCityLoader")
        return {
          CakeCityLoader: () => React.createElement(web.Text, null, "Busy"),
        };
      if (id === "@/theme/ThemeProvider")
        return { useThemedStyles: (styles) => styles };
      if (id === "@/theme/tokens") return { tokens: { color: {}, radius: {} } };
      return require(id);
    },
  };
  vm.runInNewContext(source, context);
  return context.exports;
}

test("native switch and search field retain accessible controls during motion", () => {
  const { SquashSwitch, SearchSurface } = renderModule(
    "InteractionMotion",
    false,
  );
  const toggle = renderToStaticMarkup(
    React.createElement(SquashSwitch, {
      value: true,
      accessibilityLabel: "Club colours",
    }),
  );
  assert.match(toggle, /aria-label="Club colours"/);
  assert.match(toggle, /checked/);
  const render = (expanded) =>
    renderToStaticMarkup(
      React.createElement(
        SearchSurface,
        { expanded },
        React.createElement(web.TextInput, { value: "Lotus" }),
      ),
    );
  assert.match(render(true), /Lotus/);
  assert.match(render(false), /Lotus/);
  assert.notEqual(render(false), render(true));
});

test("loading preserves button text layout and respects reduced motion", () => {
  for (const reduced of [false, true]) {
    const { ButtonContent } = renderModule("InteractionMotion", reduced);
    const markup = renderToStaticMarkup(
      React.createElement(
        ButtonContent,
        { loading: true, color: "#fff" },
        React.createElement(web.Text, null, "Sign in"),
      ),
    );
    assert.match(markup, /Sign in/);
    assert.equal(markup.includes("Busy"), reduced);
  }
});

test("skeleton never hides cached data or mounts private children while loading", () => {
  const { SkeletonHandoff } = renderModule("Skeleton", false);
  const render = (pending) =>
    renderToStaticMarkup(
      React.createElement(
        SkeletonHandoff,
        {
          pending,
          placeholder: React.createElement(web.Text, null, "Waiting"),
        },
        React.createElement(web.Text, null, "Orders"),
      ),
    );
  assert.match(render(true), /Waiting/);
  assert.doesNotMatch(render(true), /Orders/);
  assert.match(render(false), /Orders/);
  assert.doesNotMatch(render(false), /Waiting/);
});
