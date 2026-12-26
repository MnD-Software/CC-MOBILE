const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

require("./register.cjs");
const { tokens } = require("../src/theme/tokens.ts");
const { darkColors } = require("../src/theme/appearance.ts");

function loadTabs(
  file,
  reduceMotion = false,
  { os = "ios", width = 300, dark = false } = {},
) {
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useRef: (current) => ({ current }),
      useState: () => [width, () => {}],
      useCallback: (fn) => fn,
      useEffect: (fn) => fn(),
    },
    "react-native": {
      Platform: { OS: os },
      Pressable: "Pressable",
      View: "View",
      PanResponder: { create: (panHandlers) => ({ panHandlers }) },
      StyleSheet: { create: (x) => x },
      Easing: { bezier() {} },
      Animated: {
        Value: class {
          constructor(v) {
            this.value = v;
          }
          stopAnimation() {}
          setValue(v) {
            this.value = v;
          }
        },
        multiply: (value) => value,
        timing: (value, { toValue }) => ({
          start: () => value.setValue(toValue),
        }),
      },
    },
    "@/native/haptics": { selectionFeedback() {} },
    "@/theme/ThemeProvider": {
      useTheme: () => ({
        colors: dark ? darkColors : tokens.color,
        isDark: dark,
      }),
    },
    "@/design/useReducedMotion": {
      useMotionAccessibilityPreference: () => ({
        isResolved: true,
        reduceMotion,
      }),
    },
    "./search-styles": { searchHeight: 44 },
  };
  const context = { exports: {}, require: (id) => modules[id] ?? {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    context,
  );
  return context.exports;
}

test("iPhone sliding tabs retain a coloured selection and top edge on narrow and wide screens", () => {
  for (const width of [280, 335, 390, 430]) {
    for (const dark of [true, false]) {
      const { TabRail } = loadTabs("src/components/ui/CompactTabs.tsx", false, {
        os: "ios",
        width,
        dark,
      });
      const rail = TabRail({ index: 1, count: 3, onSlide() {} });
      const indicator = rail.props.children[0].props.children;
      const style = Object.assign({}, ...indicator.props.children.props.style);
      assert.equal(style.backgroundColor, dark ? "#65153D" : "#FFCAE3");
      assert.ok(style.borderTopColor);
      assert.equal(style.shadowColor, (dark ? darkColors : tokens.color).brand);
    }
  }
});

test("Android tabs show a pink selection and contrasting text before and after layout", () => {
  for (const dark of [false, true]) {
    const colors = dark ? darkColors : tokens.color;
    for (const width of [0, 280, 420]) {
      const { CompactTabs, TabRail } = loadTabs(
        "src/components/ui/CompactTabs.tsx",
        false,
        { os: "android", width, dark },
      );
      for (const slide of [true, false]) {
        const tabs = CompactTabs({
          label: "Example",
          value: "b",
          items: [
            { id: "a", label: "A" },
            { id: "b", label: "B" },
          ],
          onChange() {},
          slide,
        });
        const rail = TabRail(tabs.props);
        const indicator = rail.props.children[0].props.children;
        assert.equal(rail.props.style[1].backgroundColor, colors.brandLight);
        assert.equal(indicator.props.style.left, width ? 0 : "50%");
        assert.notEqual(indicator.props.style.opacity, 0);
        assert.equal(
          Object.assign({}, ...indicator.props.children.props.style)
            .backgroundColor,
          colors.action,
        );
        assert.equal(
          tabs.props.children[1].props.children[1].props.style.color,
          colors.onAction,
        );
        assert.equal(
          tabs.props.children[0].props.children[1].props.style.color,
          colors.ink,
        );
      }
    }
  }
});

test("celebration and studio pages accept intentional one-finger swipes and preserve vertical scrolling", () => {
  const { TabSwipeArea } = loadTabs("src/components/ui/CompactTabs.tsx");
  const selections = [];
  const area = (index, enabled = true) =>
    TabSwipeArea({
      index,
      enabled,
      count: 4,
      onChange: (i) => selections.push(i),
    }).props;
  const left = { dx: -60, dy: 2, x0: 180, numberActiveTouches: 1 };
  const swipe = area(1);
  assert.equal(swipe.onMoveShouldSetPanResponder(null, left), true);
  for (const g of [
    { ...left, dy: 100 },
    { ...left, x0: 8 },
    { ...left, numberActiveTouches: 2 },
  ])
    assert.equal(swipe.onMoveShouldSetPanResponder(null, g), false);
  assert.equal(area(3).onMoveShouldSetPanResponder(null, left), false);
  assert.equal(area(1, false).onMoveShouldSetPanResponder(null, left), false);
  for (const dx of [-60, 20, 65])
    swipe.onPanResponderRelease(null, { ...left, dx });
  assert.deepEqual(selections, [2, 0]);
});

test("pill follows a horizontal drag, snaps back on cancellation and stays in bounds", () => {
  for (const reduce of [false, true]) {
    const { TabRail } = loadTabs("src/components/ui/CompactTabs.tsx", reduce);
    const picked = [];
    const { props } = TabRail({
      index: 1,
      count: 3,
      onSlide: (i) => picked.push(i),
    });
    const gesture = { dx: 60, dy: 2, vx: 0.1, numberActiveTouches: 1 };
    const capture = props.onMoveShouldSetPanResponderCapture;
    assert.equal(capture(null, gesture), true);
    assert.equal(capture(null, { ...gesture, dy: 80 }), false);
    assert.equal(capture(null, { ...gesture, numberActiveTouches: 2 }), false);
    const position =
      props.children[0].props.children.props.style.transform[0].translateX;
    props.onPanResponderMove(null, gesture);
    assert.equal(position.value, reduce ? 1 : 1.6);
    props.onPanResponderTerminate();
    assert.equal(position.value, 1);
    for (const dx of [10, -62, 800])
      props.onPanResponderRelease(null, { ...gesture, dx });
    assert.deepEqual(picked, [0, 2]);
  }
});
test("order list swipes switch pages in both directions and ignore vertical and edge gestures", () => {
  const { OrderHistorySwipe } = loadTabs(
    "src/features/commerce/OrderHistoryTabs.tsx",
  );
  for (const tab of ["past", "active"]) {
    const changes = [];
    const { props } = OrderHistorySwipe({
      tab,
      enabled: true,
      onChange: (t) => changes.push(t),
    });
    const gesture = {
      dx: tab === "past" ? 65 : -65,
      dy: 1,
      x0: 160,
      numberActiveTouches: 1,
    };
    const capture = props.onMoveShouldSetPanResponderCapture;
    assert.equal(capture(null, gesture), true);
    assert.equal(capture(null, { ...gesture, dy: 90 }), false);
    assert.equal(capture(null, { ...gesture, x0: 8 }), false);
    props.onPanResponderRelease(null, { ...gesture, dx: 8 });
    props.onPanResponderRelease(null, gesture);
    assert.deepEqual(changes, [tab === "past" ? "active" : "past"]);
  }
});
