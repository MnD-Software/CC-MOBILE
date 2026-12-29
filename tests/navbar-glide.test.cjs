const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const web = require("react-native-web");

// Drive the real navbar's tap and route handlers without waiting for device frames.
function navbar(
  os = "web",
  isDark = false,
  bottom = 20,
  member = null,
  viewport = { width: 390, height: 844, fontScale: 1 },
) {
  const gradients = [],
    routes = [];
  const refs = [],
    effects = [],
    glides = [],
    tabs = {};
  let path = "/",
    index = 0,
    reduced = false,
    width = 358;
  const jsx = (type, props) => {
    if (
      ["NavbarCompanion", "AndroidNavigation", "FloatingRail"].includes(
        type?.name,
      )
    )
      return type(props);
    if (type === "NavbarSimba") companion = true;
    if (type === "Gradient") gradients.push(props);
    if (props.accessibilityRole === "tab")
      tabs[props.accessibilityLabel] = props;
    return { type, props };
  };
  const source = ts.transpileModule(
    fs.readFileSync("src/components/storefront/FloatingTabBar.tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const modules = {
    "@expo/vector-icons/MaterialIcons": "MaterialIcons",
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useRef: (current) => (refs[index++] ??= { current }),
      useEffect: (fn) => effects.push(fn),
      useState: (value) => [
        typeof value === "number" ? width : value,
        () => {},
      ],
      useCallback: (fn) => fn,
    },
    "react-native": {
      ...web,
      Platform: { OS: os },
      PanResponder: { create: () => ({ panHandlers: {} }) },
      Keyboard: { addListener: () => ({ remove() {} }) },
      Animated: {
        ...web.Animated,
        timing: (value, options) => ({ value, ...options }),
        sequence: (steps) => steps,
        parallel: ([travel, lens]) => ({
          start() {
            glides.push({ travel, lens });
          },
        }),
      },
      useWindowDimensions: () => viewport,
    },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "expo-router": {
      usePathname: () => path,
      useRouter: () => ({
        navigate(path) {
          routes.push(path);
        },
      }),
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ left: 0, right: 0, bottom }),
    },
    "@/theme/ThemeProvider": {
      useTheme: () => ({ colors: {}, isDark }),
      useThemedStyles: (styles) => styles,
    },
    "@/theme/tokens": { tokens: { color: {} } },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: member }) },
    "@/features/commerce/store": { usePreferences: () => member?.enabled },
    "@/features/account/NavbarSimba": { NavbarSimba: "NavbarSimba" },
    "@/auth/staff-routing": { isStaffRole: () => false },
    "@/design/useReducedMotion": { useReducedMotion: () => reduced },
    "@/design/GlassProvider": { useGlassSettings: () => ({ solid: false }) },
    "@/native/haptics": { selectionFeedback() {} },
  };
  const context = { exports: {}, require: (id) => modules[id] ?? {} };
  vm.runInNewContext(source, context);
  let companion = false;
  function render(route, reduce = false, railWidth = 358) {
    companion = false;
    path = route;
    reduced = reduce;
    width = railWidth;
    index = 0;
    effects.length = 0;
    context.exports.FloatingTabBar({});
    for (const effect of effects) effect();
    return companion;
  }
  return { render, tabs, glides, gradients, routes };
}

test("Walking Simba follows the member switch even when device motion is reduced", () => {
  for (const platform of ["ios", "android", "web"]) {
    const member = { enabled: false };
    const { render } = navbar(platform, false, 20, member);
    assert.equal(render("/", true), false);
    member.enabled = true;
    for (const route of ["/", "/shop", "/rewards", "/orders"]) {
      assert.equal(render(route, true), true);
      assert.equal(render(route, false), true);
    }
    assert.equal(render("/account", true), false);
    member.enabled = false;
    assert.equal(render("/shop"), false);
  }
});

test("Android shows five Material tabs with native ripple and no floating lens", () => {
  for (const dark of [true, false])
    for (const width of [320, 412]) {
      const { render, tabs, gradients, routes, glides } = navbar(
        "android",
        dark,
        width === 320 ? 48 : 16,
        null,
        { width, height: 800, fontScale: 1 },
      );
      render("/orders");
      assert.equal(Object.keys(tabs).length, 5);
      for (const [name, tab] of Object.entries(tabs)) {
        assert.equal(tab.accessibilityState.selected, name === "Orders");
        assert.ok(tab.android_ripple.color);
        assert.equal(tab.style.minHeight, width === 320 ? 60 : 68);
        assert.equal(tab.children[0].props.children.type, "MaterialIcons");
      }
      tabs.Shop.onPress();
      assert.deepEqual(routes, ["/(tabs)/shop"]);
      assert.equal(gradients.length, 0);
      assert.equal(glides.length, 0);
    }
});

test("rapid taps glide immediately, route confirmation does not restart, and back follows the route", () => {
  const { render, tabs, glides } = navbar();
  render("/");
  assert.equal(glides.length, 0);
  tabs.Orders.onPress();
  tabs.Shop.onPress();
  assert.deepEqual(
    glides.map((step) => step.travel.toValue),
    [216, 72],
  );
  render("/shop");
  assert.equal(glides.length, 2);
  assert.equal(tabs.Shop["aria-selected"], true);
  assert.equal(tabs.Profile["aria-selected"], false);
  assert.equal(glides[1].lens.at(-1).toValue, 0);
  render("/product/lotus");
  assert.equal(glides.length, 2);
  render("/");
  assert.equal(glides.at(-1).travel.toValue, 0);
  render("/orders", true);
  render("/account", false, 408);
  assert.equal(glides.length, 3);
  assert.equal(tabs.Profile["aria-selected"], true);
});

test("returning to Home before a route commits cancels the pending destination", () => {
  for (const os of ["ios", "android"]) {
    const { render, tabs, routes, glides, gradients } = navbar(os);
    render("/");
    tabs.Orders.onPress();
    tabs.Home.onPress();
    assert.deepEqual(routes, ["/(tabs)/orders", "/(tabs)"]);
    if (os === "android") {
      assert.equal(glides.length, 0);
      continue;
    }
    assert.equal(glides.at(-1).travel.toValue, 0);
    assert.equal(glides.at(-1).travel.useNativeDriver, true);
    assert.ok(glides.every((g) => g.travel.duration <= 245));
    for (const { lens } of glides) {
      const [stretch, compression, rebound, rest] = lens;
      assert.ok(stretch.toValue > 0 && compression.toValue < 0);
      assert.ok(rebound.toValue > 0 && rebound.toValue < -compression.toValue);
      assert.equal(rest.toValue, 0);
      assert.ok(
        lens.every((step) => step.useNativeDriver && !step.isInteraction),
      );
    }
    assert.ok(gradients.some((g) => g.locations?.[1] === 0.48));
  }
});
