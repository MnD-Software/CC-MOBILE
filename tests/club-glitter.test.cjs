const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const source = ts.transpileModule(
  fs.readFileSync("src/features/account/MilestoneProgressBar.tsx", "utf8"),
  {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;

function render({
  active = true,
  focused = true,
  current = 50,
  accessibilityReduced = false,
} = {}) {
  const loops = [],
    cleanup = [],
    stars = [];
  class Value {
    setValue() {}
    stopAnimation() {}
    interpolate() {
      return new Value();
    }
  }
  function jsx(type, props) {
    if (props.name === "sparkles") stars.push(props.size);
    return { type, props };
  }
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useState: () => [320, () => {}],
      useRef: (current) => ({ current }),
      useEffect: (effect) => cleanup.push(effect()),
    },
    "@/design/useReducedMotion": {
      useReducedMotion: () => accessibilityReduced,
    },
    "@/design/useScreenActive": { useScreenActive: () => focused },
    "react-native": {
      Platform: { OS: "ios" },
      StyleSheet: { create: (styles) => styles },
      Easing: { out: (x) => x },
      Animated: {
        Value,
        timing: (_, options) => ({ options, start() {}, stop() {} }),
        loop: (animation) => ({
          start() {
            loops.push(animation.options);
          },
          stop() {
            loops.pop();
          },
        }),
      },
    },
  };
  const context = { exports: {}, require: (name) => modules[name] ?? {} };
  vm.runInNewContext(source, context);
  const bar = context.exports.MilestoneProgressBar({
    active,
    current,
    total: 100,
  });
  return {
    bar,
    stars,
    loops,
    unmount: () => cleanup.forEach((stop) => stop?.()),
  };
}

test("Club uses the original shimmer timing and pauses behind the card or off screen", () => {
  const { loops, stars, unmount } = render();
  assert.equal(loops.length, 1);
  assert.equal(loops[0].useNativeDriver, true);
  assert.equal(loops[0].duration, 2600);
  assert.deepEqual(stars, [9, 16]);
  unmount();
  assert.equal(loops.length, 0);
  for (const props of [{ active: false }, { focused: false }, { current: 0 }])
    assert.equal(render(props).loops.length, 0);
});

test("reduced motion keeps static glints, including at the first milestone", () => {
  for (const current of [1, 50, 100]) {
    const { loops, stars, bar } = render({
      current,
      accessibilityReduced: true,
    });
    assert.equal(loops.length, 0);
    assert.ok(stars.length > 0);
    assert.equal(bar.props["aria-valuenow"], current);
  }
  assert.equal(render({ current: 0 }).stars.length, 0);
});
