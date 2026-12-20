const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

test("Pink Simba greets every five seconds and pauses for focus, press, sheet and reduced motion", () => {
  let active = true,
    reduced = false,
    cleanup,
    starts = 0,
    stops = 0;
  const jsx = () => null;
  const modules = {
    react: {
      useRef: (current) => ({ current }),
      useEffect: (effect) => {
        cleanup = effect();
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "expo-image": { Image: "Image" },
    "@/design/useReducedMotion": { useReducedMotion: () => reduced },
    "@/design/useScreenActive": { useScreenActive: () => active },
    "react-native": {
      Easing: { inOut: (fn) => fn, sin: Math.sin },
      Animated: {
        Value: class {
          setValue() {}
          interpolate() {}
        },
        timing: (_, config) => config,
        delay: (duration) => ({ duration }),
        sequence: (steps) => steps,
        loop: (steps) => ({
          start() {
            starts++;
            assert.equal(
              steps.reduce((sum, step) => sum + step.duration, 0),
              5000,
            );
            const motion = steps.filter((step) => step.toValue !== undefined);
            assert.ok(
              motion.every(
                (step) => step.useNativeDriver && !step.isInteraction,
              ),
            );
            assert.equal(motion.at(-1).toValue, 0);
            assert.ok(steps.at(-1).duration >= 3000);
          },
          stop() {
            stops++;
          },
        }),
      },
    },
  };
  const context = { exports: {}, require: (name) => modules[name] };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/account/PinkSimba.tsx", "utf8"),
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
  const { PinkSimba, PinkSimbaArtist } = context.exports;
  PinkSimba({});
  assert.equal(starts, 1);
  cleanup();
  assert.equal(stops, 1);
  PinkSimba({ animate: false });
  PinkSimbaArtist({});
  assert.equal(starts, 2);
  cleanup();
  assert.equal(stops, 2);
  PinkSimbaArtist({ pressed: true });
  PinkSimbaArtist({ animate: false });
  active = false;
  PinkSimba({});
  PinkSimbaArtist({});
  active = true;
  reduced = true;
  PinkSimba({});
  PinkSimbaArtist({});
  assert.equal(starts, 2);
});
