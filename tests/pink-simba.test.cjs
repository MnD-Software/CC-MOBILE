const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

test("gravity sends Simba downhill and ignores small tremors while balancing", () => {
  const { downhill } = require("../src/features/account/simba-balance.ts");
  let side = 0;
  const readings = [
    0,
    0.3,
    -0.4,
    0.7,
    0.9,
    0.65,
    0.45,
    0.35,
    0,
    -0.9,
    -0.6,
    3.5,
    0,
    NaN,
  ];
  assert.deepEqual(
    readings.map((x) => (side = downhill(x, side))),
    [0, 0, 0, 0, 1, 1, 1, 0, 0, -1, -1, 1, 0, 0],
  );
});

test("The Home artist stays still while welcome greetings respect focus and reduced motion", () => {
  let active = true,
    reduced = false,
    cleanup,
    starts = 0,
    stops = 0;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "../../../assets/simba-chef.png": 77,
    "./simba-accessories": require("../src/features/account/simba-accessories.ts"),
    react: {
      useRef: (current) => ({ current }),
      useEffect: (effect) => {
        cleanup = effect();
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "expo-image": { Image: "Image" },
    "../../components/ui/svg-uri": require("../src/components/ui/svg-uri.ts"),
    "../auth/authArtwork": { authArtwork: (image) => image },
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
  const [face, ...layers] = context.exports.welcomePortraits;
  assert.equal(face, 77);
  for (const { uri } of layers) {
    assert.match(uri, /^data:image\/svg\+xml;base64,/);
    const xml = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
    assert.match(xml, /^<svg\b[\s\S]+<\/svg>$/);
    assert.doesNotMatch(xml, /undefined|NaN/);
  }
  const { PinkSimba, PinkSimbaArtist } = context.exports;
  PinkSimba({});
  assert.equal(starts, 1);
  cleanup();
  assert.equal(stops, 1);
  PinkSimba({ animate: false });
  const painter = PinkSimbaArtist();
  const faceLayers = painter.type(painter.props);
  assert.equal(painter.props.kind, "artist");
  assert.equal(faceLayers.props.style.transform, undefined);
  assert.equal(starts, 1);
  assert.equal(stops, 1);
  const { costumes, paws } = modules["./simba-accessories"];
  const sources = [...Object.values(costumes), paws].map(({ uri }) => uri);
  assert.equal(new Set(sources).size, 4);
  for (const source of sources) {
    const svg = Buffer.from(source.split(",")[1], "base64").toString("utf8");
    assert.match(svg, /^<svg[\s\S]+<\/svg>$/);
    assert.doesNotMatch(svg, /undefined|NaN/);
  }
  active = false;
  PinkSimba({});
  PinkSimbaArtist({});
  active = true;
  reduced = true;
  PinkSimba({});
  PinkSimbaArtist({});
  context.exports.SignupSimba({ size: 108 });
  assert.equal(starts, 1);
  reduced = false;
  const greeting = context.exports.SignupSimba({ size: 108 });
  const [portrait, wink] = greeting.props.children;
  assert.equal(portrait.type, "Image");
  assert.equal(portrait.props.source, face);
  assert.equal(portrait.props.style.opacity, undefined);
  assert.equal(wink.props.style.position, "absolute");
  const overlay = Buffer.from(
    wink.props.children.props.source.uri.split(",")[1],
    "base64",
  ).toString("utf8");
  assert.match(overlay, /M244 194Q259 178 281 191/);
  assert.doesNotMatch(overlay, /#FFCB39|#08A8DA/);
  assert.equal(starts, 2);
  cleanup();
  assert.equal(stops, 2);
});

test("the profile pet walks, runs and sleeps without resizing the Club card", () => {
  let reduced = false,
    focused = true,
    loops = 0,
    stops = 0,
    cleanup;
  const interpolations = [];
  const modules = {
    "./simba-balance": require("../src/features/account/simba-balance.ts"),
    react: {
      useMemo: (fn) => fn(),
      useRef: (current) => ({ current }),
      useState: () => [260, () => {}],
      useEffect: (fn) => {
        cleanup = fn();
      },
    },
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
    "@/design/useReducedMotion": { useReducedMotion: () => reduced },
    "@/design/useScreenActive": { useScreenActive: () => focused },
    "expo-image": { Image: "Image" },
    "../../components/ui/svg-uri": require("../src/components/ui/svg-uri.ts"),
    "../auth/authArtwork": { authArtwork: (image) => image },
    "react-native": {
      View: "View",
      Easing: { linear: (t) => t },
      Animated: {
        View: "Animated.View",
        Value: class {
          setValue() {}
          interpolate(spec) {
            interpolations.push(spec);
            return { interpolate: () => 0 };
          }
        },
        timing: (_, config) => config,
        loop: (animation) => ({
          start() {
            loops++;
            assert.equal(animation.toValue, animation.duration);
            assert.ok(animation.useNativeDriver && !animation.isInteraction);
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
      fs.readFileSync("src/features/account/PixelSimba.tsx", "utf8"),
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
  const { PixelSimba, navbarRoutine, navbarPet } = context.exports;
  const stride = navbarPet.width;
  assert.equal(stride, 34);
  const {
    sampleTrack,
    resumeStride,
    initialBalance,
    advanceBalance,
    rimFall,
    hiddenAt,
    fallDuration,
    slideSpeed,
  } = require("../src/features/account/simba-balance.ts");
  for (const width of [320, 360, 375, 390, 412, 430]) {
    const distance = width - 24 - 2 * 28 - stride;
    const routine = navbarRoutine(distance);
    for (const facing of [-1, 1]) {
      for (const x of [
        0,
        1,
        distance * 0.24,
        distance / 2,
        distance - 1,
        distance,
      ]) {
        const t = resumeStride(routine.travel, routine.returnStart, x, facing);
        assert.ok(
          Math.abs(sampleTrack(routine.travel, t) - x) < 0.01,
          "no teleport after a tilt",
        );
        assert.equal(sampleTrack(routine.tumble, t), 0);
        assert.equal(sampleTrack(routine.facing, t), facing);
      }
    }
  }
  assert.equal(slideSpeed(9.8), slideSpeed(7));
  assert.ok(slideSpeed(9.8) < 0.7);
  assert.ok(rimFall(800).y > rimFall(400).y);
  assert.ok(
    rimFall(1040).x >= 28 + stride && rimFall(1040).y < 24,
    "clears the rim before dropping past the icons",
  );
  assert.ok(rimFall(470).y < rimFall(320).y);
  assert.ok(rimFall(750).y < rimFall(630).y);
  assert.ok(rimFall(750).y > rimFall(470).y);
  assert.ok(
    rimFall(1280).y - rimFall(1180).y > rimFall(1000).y - rimFall(900).y,
  );
  for (let ms = hiddenAt; ms <= hiddenAt + 1000; ms += 20)
    assert.equal(rimFall(ms).opacity, 0);
  assert.ok(rimFall(fallDuration - 140).y < 0);
  assert.equal(rimFall(fallDuration).y, 0);
  assert.equal(rimFall(fallDuration).opacity, 1);
  for (const fps of [30, 60, 120]) {
    const distance = 288;
    const routine = navbarRoutine(distance);
    for (const facing of [-1, 1]) {
      // Nap positions are rounded to whole pixels. Start mid-stride.
      const x = distance / 2 + facing * 0.1;
      let state = {
        ...initialBalance,
        x,
        facing,
        time: resumeStride(routine.travel, routine.returnStart, x, facing),
      };
      function tilt(gravity, seconds) {
        for (let i = 0; i < Math.round(seconds * fps); i++) {
          state = advanceBalance(state, gravity, 1000 / fps, distance, routine);
          assert.equal(
            state.facing,
            facing,
            "tilting never turns Simba around",
          );
        }
      }
      const start = state;
      tilt(facing * 3, 0.15);
      assert.equal(state.mode, "slide", "downhill movement has no resistance");
      state = start;
      tilt(-facing, 0.35);
      assert.equal(state.mode, "struggle");
      assert.ok((state.x - x) * facing > 2, "Simba initially gains ground");
      const gained = state.x;
      tilt(0, 0.45);
      assert.equal(state.mode, "walk", "leveling saves Simba from sliding");
      assert.ok((state.x - gained) * facing > 0);
      state = start;
      tilt(-facing, 0.25);
      tilt(facing * 3, 0.2);
      assert.equal(state.mode, "slide");
      assert.ok(state.velocity * facing > 0);
      state = start;
      tilt(-facing * 9, 1.1);
      assert.equal(state.mode, "slide", "a steep tilt wins sooner");
      state = start;
      tilt(-facing, 1.1);
      assert.equal(state.mode, "struggle");
      assert.ok((state.x - gained) * facing < 0, "the paws start slipping");
      tilt(-facing, 0.65);
      assert.equal(state.mode, "slide");
      assert.ok((x - state.x) * facing > 0, "tail first on a backwards slope");
      const gentle = Math.abs(state.velocity);
      tilt(-6 * facing, 0.3);
      assert.ok(Math.abs(state.velocity) > gentle * 4);
      tilt(facing * 3, 0.4);
      assert.ok(state.velocity * facing > 0);
      const landing = state.x;
      tilt(0, 0.4);
      assert.equal(state.mode, "walk");
      assert.ok(Math.abs(state.x - landing) < 3);
      tilt(-facing * 9, 2.1);
      assert.equal(state.mode, "fall");
      assert.equal(state.x, facing === 1 ? 0 : distance);
      tilt(-facing * 9, 3);
      assert.equal(state.mode, "recover");
      assert.ok(state.x > 0 && state.x < distance);
      tilt(0, 0.45);
      assert.equal(state.mode, "walk");
    }
  }
  const tree = PixelSimba({ animate: true });
  const uri =
    tree.props.children.props.children.props.children.props.source.uri;
  assert.match(uri, /^data:image\/svg\+xml;base64,/);
  const svg = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
  assert.match(svg, /crispEdges/);
  assert.doesNotMatch(svg, /undefined|NaN/);
  assert.equal(tree.props.style.position, "absolute");
  assert.equal(tree.props.children.props.style.width, stride);
  assert.equal(tree.props.children.props.style.height, 18);
  const [travel, facing, frames] = interpolations;
  for (const track of interpolations) {
    assert.ok(track.inputRange.every((n, i, all) => !i || n > all[i - 1]));
    assert.equal(track.inputRange.length, track.outputRange.length);
  }
  assert.equal(travel.outputRange.at(-1), 0);
  assert.ok(
    Math.max(...travel.outputRange) <= 260 &&
      Math.max(...travel.outputRange) >= 244,
  );
  assert.deepEqual(
    Array.from(facing.outputRange),
    [1, 1, -1, -1, 1, 1, -1, -1, 1, 1, -1, -1, 1, 1],
  );
  assert.ok(frames.outputRange.every((x) => x % stride === 0));
  assert.equal(new Set(frames.outputRange).size, 19);
  const sleeping = frames.outputRange.findIndex((x) => x === -3 * stride);
  assert.ok(
    frames.inputRange[sleeping + 1] - frames.inputRange[sleeping] > 800,
  );
  const speeds = travel.outputRange
    .slice(1)
    .map(
      (x, i) =>
        (Math.abs(x - travel.outputRange[i]) * 1000) /
        (travel.inputRange[i + 1] - travel.inputRange[i]),
    );
  assert.ok(speeds.some((n) => n > 20 && n < 25));
  assert.ok(speeds.some((n) => n > 80 && n < 85));
  // A complete walking round trip precedes the short lead-in and first sprint.
  const moves = speeds.flatMap((speed, i) =>
    speed ? [[travel.outputRange[i + 1], Math.round(speed)]] : [],
  );
  assert.deepEqual(
    Array.from(moves.slice(0, 4), (pair) => Array.from(pair)),
    [
      [260, 23],
      [0, 23],
      [48, 23],
      [260, 83],
    ],
  );
  assert.ok(
    frames.inputRange[sleeping] >
      travel.inputRange[travel.outputRange.indexOf(48) + 1],
  );
  cleanup();
  interpolations.length = 0;
  const royal = PixelSimba({ animate: true, royal: true });
  assert.equal(royal.props.pointerEvents, "none");
  const [tumble, visibility, stroll, rotation, , poses] = interpolations;
  const hidden = tumble.outputRange.findIndex((y) => y === 84);
  assert.ok(hidden > 0 && tumble.outputRange[hidden + 1] < 0);
  assert.equal(visibility.outputRange[hidden], 0);
  assert.equal(visibility.outputRange[hidden + 1], 0);
  assert.equal(visibility.outputRange.at(-1), 1);
  assert.equal(rotation.outputRange.at(-1), "0deg");
  for (let ms = hiddenAt + 1000; ms <= fallDuration; ms += 10) {
    const landing = rimFall(ms);
    assert.ok(landing.y <= 1, "the return stays above the buttons");
    assert.equal(landing.x, 0);
  }
  assert.equal(
    Math.round(tumble.inputRange[hidden + 1] - tumble.inputRange[hidden]),
    1000,
  );
  assert.equal(tumble.outputRange.at(-1), 0);
  assert.ok(stroll.outputRange.includes(260));
  assert.ok(
    stroll.outputRange.some(
      (x, i) =>
        x > 0 &&
        x < 260 &&
        x === stroll.outputRange[i + 1] &&
        stroll.inputRange[i + 1] - stroll.inputRange[i] > 8000,
    ),
  );
  assert.ok(
    poses.outputRange.every(
      (x) => Math.abs(x) < 13 * stride || Math.abs(x) >= 19 * stride,
    ),
  );
  assert.ok(
    poses.outputRange.includes(-19 * stride) &&
      poses.outputRange.includes(-20 * stride),
  );
  assert.ok(Math.max(...stroll.outputRange) >= 260 + 28 + stride);
  assert.ok(stroll.inputRange.every((n, i, arr) => !i || n > arr[i - 1]));
  assert.ok(poses.outputRange.includes(-3 * stride));
  cleanup();
  interpolations.length = 0;
  const welcome = PixelSimba({ animate: true, welcome: true });
  assert.equal(welcome.props.pointerEvents, "none");
  const [welcomeTravel, , welcomeFrames] = interpolations;
  assert.equal(welcomeFrames.outputRange[0], -3 * stride);
  assert.ok(welcomeTravel.inputRange[1] >= 2600);
  assert.equal(welcomeTravel.outputRange[1], 0);
  assert.ok(welcomeTravel.outputRange.includes(260));
  assert.equal(welcomeTravel.outputRange.at(-1), 0);
  assert.ok(welcomeFrames.outputRange.every((x) => Math.abs(x) < 13 * stride));
  cleanup();
  PixelSimba({ animate: false });
  reduced = true;
  PixelSimba({ animate: true });
  assert.equal(loops, 3);
  PixelSimba({ animate: true, royal: true });
  assert.equal(loops, 4);
  cleanup();
  reduced = false;
  focused = false;
  PixelSimba({ animate: true });
  PixelSimba({ animate: true, royal: true });
  assert.equal(loops, 4);
  assert.equal(stops, 4);
});

test("accelerometer tilt drives the same downhill motion at different frame rates and sensor scales", () => {
  const {
    filteredTilt,
    downhill,
  } = require("../src/features/account/simba-balance.ts");
  for (const hz of [30, 60, 120]) {
    for (const g of [1, 9.81]) {
      let slope = 0;
      const sample = (roll, frames) => {
        for (let i = 0; i < frames; i++)
          slope = filteredTilt(
            slope,
            { x: g * Math.sin(roll), y: -g * Math.cos(roll), z: 0 },
            1000 / hz,
          );
      };
      sample(0.15, Math.ceil(0.2 * hz));
      assert.equal(downhill(slope, 0), 1);
      sample(-0.4, Math.ceil(0.2 * hz));
      assert.equal(downhill(slope, 1), -1);
      sample(0, Math.ceil(0.35 * hz));
      assert.equal(downhill(slope, -1), 0);
    }
  }
  for (const x of [0, NaN, Infinity, 22])
    assert.equal(filteredTilt(0, { x, y: 0, z: 0 }, 16), 0);
});

test("Club paws perch over the rim without covering controls on compact and large phones", () => {
  let width = 320;
  const element = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx: element, jsxs: element },
    "react-native": {
      View: "view",
      useWindowDimensions: () => ({ width, height: width * 2 }),
    },
    "./member-card": require("../src/features/account/member-card.ts"),
    "./PinkSimba": { PinkSimba: "head", SimbaPaws: "paws" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/components/ui/Typography": { Text: "text" },
    "./club-welcome-copy": { clubWelcomeCopy: () => ({ message: "Welcome" }) },
  };
  const context = { exports: {}, require: (id) => modules[id] };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/account/ClubWelcome.tsx", "utf8"),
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
  for (width of [320, 360, 375, 390, 430, 768]) {
    const { compact, vertical } = modules["./member-card"].clubLayout(
      width,
      width * 2,
    );
    for (const name of ["", "Alexandra with a very long greeting"]) {
      const welcome = context.exports.ClubWelcome({ name, perched: true });
      const perch = welcome.props.children[1];
      const [portrait, grip] = perch.props.children;
      assert.equal(portrait.props.children.props.animate, false);
      assert.equal(welcome.props.style.marginBottom, -(compact ? 9 : 12));
      assert.equal(perch.props.style.alignSelf, "flex-end");
      assert.equal(perch.props.pointerEvents, "none");
      assert.equal(grip.props.children.type, "paws");
      assert.equal(
        grip.props.children.props.size,
        portrait.props.children.props.size,
      );
      const overlap = -grip.props.style.bottom;
      assert.ok(overlap > 4 && overlap <= vertical);
    }
    const loading = context.exports.ClubWelcome({ name: "Sam" });
    assert.equal(loading.props.children[1].props.children[1], false);
  }
});
