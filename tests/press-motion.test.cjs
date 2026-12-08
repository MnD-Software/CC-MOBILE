const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");

function load(reduced = false) {
  const calls = [],
    cleanups = [];
  class Value {
    constructor(value) {
      this.value = value;
    }
    stopAnimation() {
      calls.push("stop");
    }
    setValue(value) {
      this.value = value;
    }
  }
  const animate = (type) => (value, options) => ({
    start() {
      calls.push({ type, options });
      value.value = options.toValue;
    },
  });
  const modules = {
    react: {
      useRef: (value) => ({ current: value }),
      useEffect: (fn) => cleanups.push(fn()),
    },
    "react-native": {
      Animated: { Value, timing: animate("timing"), spring: animate("spring") },
      Easing: { quad: "quad", out: (v) => v },
    },
    "./useReducedMotion": { useReducedMotion: () => reduced },
  };
  const context = {
    exports: {},
    require: (id) => {
      assert.ok(modules[id], id);
      return modules[id];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/design/usePressMotion.ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  return { run: context.exports.usePressMotion, calls, cleanups };
}

test("press feedback interrupts cleanly, uses the native driver and returns to rest without overshoot", () => {
  const s = load(),
    motion = s.run();
  motion.pressIn();
  assert.equal(motion.scale.value, 0.975);
  motion.pressOut();
  assert.equal(motion.scale.value, 1);
  const animations = s.calls.filter((v) => typeof v === "object");
  assert.deepEqual(
    animations.map((v) => v.type),
    ["timing", "spring"],
  );
  assert.ok(
    animations.every(
      (v) => v.options.useNativeDriver && !v.options.isInteraction,
    ),
  );
  assert.equal(animations[1].options.overshootClamping, true);
  const stops = s.calls.length;
  s.cleanups[0]();
  assert.equal(s.calls.length, stops + 1);
});

test("disabled and reduced-motion buttons stay still", () => {
  for (const [reduced, disabled] of [
    [true, false],
    [false, true],
  ]) {
    const s = load(reduced),
      motion = s.run(disabled);
    motion.pressIn();
    motion.pressOut();
    assert.equal(motion.scale.value, 1);
    assert.equal(s.calls.filter((v) => typeof v === "object").length, 0);
  }
});
