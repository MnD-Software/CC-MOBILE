require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {
  cakeLook,
  cakeWeightKg,
  cakeSceneConfig,
  sceneHtml,
  cakeSceneUpdate,
  cakeScene,
  sceneJson,
} = require("../src/features/studio/cake-scene.ts");

test("only camera mode renders the scene over a transparent canvas", () => {
  const config = cakeSceneConfig({
    name: "Vanilla",
    colour: "#FCEDEE",
    message: "",
    candles: false,
  });
  assert.match(sceneHtml(config), /CAMERA_MODE=false/);
  const html = sceneHtml(config, true);
  assert.match(html, /background:transparent/);
  assert.match(html, /CAMERA_MODE=true/);
  assert.doesNotThrow(
    () => new vm.Script(html.split("<script>")[1].split("</script>")[0]),
  );
});

test("flavour names choose an illustrative look without inventing products", () => {
  assert.equal(cakeLook("Black Forest Gateau").fruit, "cherry");
  assert.equal(cakeLook("Chocolate Fudge").drip, "#3A1D14");
  assert.equal(cakeLook("Salted Caramel").drip, "#B26A28");
  assert.equal(cakeLook("Red Velvet").sponge, "#9A2431");
  assert.equal(cakeLook("Strawberry Delight").fruit, "strawberry");
  assert.deepEqual(cakeLook(null), cakeLook("Plain Vanilla"));
  assert.equal(cakeLook("Vanilla").drip, null);
});

test("inventory sizes become a bounded weight and ignore malformed attributes", () => {
  assert.equal(cakeWeightKg([{ value: "1 Kg" }]), 1);
  assert.equal(cakeWeightKg([{ value: "1.5kg" }]), 1.5);
  assert.equal(cakeWeightKg([{ value: "Half kg" }]), 0.5);
  assert.equal(cakeWeightKg([{ value: "500 g" }]), 0.5);
  assert.equal(cakeWeightKg([{ value: null }, { value: "Buttercream" }]), null);
  assert.equal(cakeWeightKg(null), null);
  assert.equal(
    cakeSceneConfig({
      colour: "#FFFFFF",
      message: "",
      candles: false,
      reduceMotion: false,
      sizeKg: 40,
    }).sizeKg,
    25,
  );
  assert.equal(
    cakeSceneConfig({
      colour: "#FFFFFF",
      message: "",
      candles: false,
      reduceMotion: false,
    }).sizeKg,
    1,
  );
});

test("scene config rejects unsafe colours and long messages", () => {
  const config = cakeSceneConfig({
    colour: "red;}</script>",
    message: "x".repeat(80),
    candles: true,
    reduceMotion: true,
    backdrop: ["#FFF", "javascript:"],
  });
  assert.equal(config.colour, "#FFF8EE");
  assert.equal(config.message.length, 32);
  assert.deepEqual(config.backdrop, ["#FFFFFF", "#F6E9EF"]);
});

test("customer text cannot break out of the inline script or injected update", () => {
  const config = cakeSceneConfig({
    colour: "#FFFFFF",
    message: "</script><b>hi" + String.fromCharCode(0x2028),
    candles: false,
    reduceMotion: true,
  });
  const json = sceneJson(config);
  assert.doesNotMatch(json, /<\/script>/i);
  assert.ok(!json.includes(String.fromCharCode(0x2028)));
  assert.deepEqual(JSON.parse(json), config);
  const html = cakeScene({ ...config, flavour: "Vanilla" });
  assert.equal(html.match(/<\/script>/g).length, 1);
  let received = null;
  vm.runInNewContext(cakeSceneUpdate(config), {
    window: { cakeUpdate: (value) => (received = value) },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(received)), config);
});

test("the embedded renderer is syntactically valid and stays offline", () => {
  const html = cakeScene({
    colour: "#F7B6D2",
    message: "Happy Birthday",
    candles: true,
    sprinkles: true,
    flavour: "Black Forest",
    sizeKg: 2,
    slice: true,
    reduceMotion: false,
  });
  const script = html.slice(
    html.indexOf("<script>") + 8,
    html.lastIndexOf("</script>"),
  );
  assert.doesNotThrow(() => new vm.Script(script));
  assert.doesNotMatch(html, /https?:\/\//);
  assert.match(html, /design illustration/i);
});

test("erasing or replacing a message keeps every remaining letter visible while appended text can animate", () => {
  const ts = require("typescript");
  const html = cakeScene({
    colour: "#FFFFFF",
    message: "Happy",
    candles: false,
    reduceMotion: false,
  });
  const script = html.slice(
    html.indexOf("<script>") + 8,
    html.lastIndexOf("</script>"),
  );
  const ast = ts.createSourceFile(
    "scene.js",
    script,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  let helper;
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === "messageReveal")
      helper = node;
    else ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.ok(helper);
  const context = {};
  vm.runInNewContext(helper.getText(ast), context);
  for (const [before, after] of [
    ["Happy", "Happ"],
    ["Happy Birthday", "Hapy Birthday"],
    ["Happy", "Hello"],
    ["H", ""],
  ]) {
    assert.equal(
      context.messageReveal(before, after, 0.1, 0.9, true).progress,
      1,
    );
  }
  const append = context.messageReveal("Happ", "Happy", 0.1, 0.9, true);
  assert.equal(append.progress, 0);
  assert.ok(append.from > 0.1 && append.from < 0.9);
  assert.equal(context.messageReveal("H", "Ha", 0.1, 0.9, false).progress, 1);
});

test("dragging the served slice keeps the cake still and locks the target until release", () => {
  const html = cakeScene({
    colour: "#EEAACC",
    slice: true,
    served: true,
    reduceMotion: true,
  });
  const events = {};
  const ctx = {
    STUDIO: false,
    canvas: {
      addEventListener: (kind, fn) => {
        events[kind] = fn;
      },
    },
    performance: { now: () => 700 },
    wake() {},
    poke() {
      assert.fail("drag triggered tap");
    },
  };
  vm.runInNewContext(
    html.slice(
      html.indexOf("var plateAngle="),
      html.indexOf("// Frames the whole design"),
    ) +
      html.slice(
        html.indexOf("canvas.addEventListener('pointerdown'"),
        html.indexOf("canvas.addEventListener('wheel'"),
      ),
    ctx,
  );
  ctx.plateBounds = { left: 210, right: 325, top: 80, bottom: 200 };
  const point = (type, clientX, clientY = 105, pointerId = 1) =>
    events[type]({ type, clientX, clientY, pointerId });
  const { yaw, pitch } = ctx.cam;
  const initial = ctx.plateAngle;
  point("pointerdown", 238);
  point("pointermove", 112, 146);
  point("pointerup", 112, 146);
  assert.notEqual(ctx.plateAngle, initial);
  assert.equal(ctx.cam.yaw, yaw);
  assert.equal(ctx.cam.pitch, pitch);
  const rotated = ctx.plateAngle;
  point("pointerdown", 105);
  point("pointermove", 268);
  point("pointercancel", 268);
  assert.notEqual(ctx.cam.yaw, yaw);
  assert.equal(ctx.plateAngle, rotated);
  assert.ok(
    Math.abs(ctx.sliceTurn(ctx.cam.yaw, rotated, 1) - ctx.cam.yaw - rotated) <
      1e-8,
  );
  point("pointerdown", 250);
  point("pointerdown", 110, 105, 2);
  point("pointermove", 310);
  assert.notEqual(ctx.cam.zoom, 1);
  assert.equal(ctx.plateAngle, rotated);
  point("pointercancel", 310);
  point("pointercancel", 110, 105, 2);
  assert.equal(ctx.plateDrag, null);
});

function renderedOrbit() {
  const config = cakeSceneConfig({
    colour: "#FFBB99",
    autoRotate: true,
    reduceMotion: false,
  });
  const html = sceneHtml(config);
  const events = {};
  const timers = new Map();
  let now = 1000,
    wakeCount = 0;
  const ctx = {
    cur: config,
    CAMERA_MODE: false,
    STUDIO: false,
    TAU: 2 * Math.PI,
    document: { hidden: false },
    anim: { sliceT: 0 },
    performance: { now: () => now },
    canvas: { addEventListener: (type, fn) => (events[type] = fn) },
    setTimeout: (cb, ms) => {
      timers.set(cb, now + ms);
      return cb;
    },
    clearTimeout: (cb) => timers.delete(cb),
    wake: () => wakeCount++,
    framing: null,
    fitTarget: () => ({}),
    controlInset: () => ({}),
  };
  const part = (start, end) =>
    html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
  vm.runInNewContext(
    part("var plateAngle=", "// Frames the whole design") +
      part("canvas.addEventListener('pointerdown'", "function poke()") +
      part("function cameraTarget(", "function wake()"),
    ctx,
  );
  return {
    ctx,
    events,
    timers,
    wakes: () => wakeCount,
    step(ms) {
      now += ms;
      for (const [fn, at] of timers)
        if (now >= at) {
          timers.delete(fn);
          fn();
        }
      return ctx.orbit(now, Math.min(0.05, ms / 1000));
    },
  };
}

test("a plain cake wakes from idle, eases back after drag and keeps a stable fit", () => {
  const { ctx, step, events, timers, wakes } = renderedOrbit();
  const fit = () => ctx.cameraTarget(390, 240);
  const target = fit();
  const down = { pointerId: 1, clientX: 5, clientY: 5 };
  ctx.pauseOrbit(750);
  assert.equal(step(50), false);
  assert.equal(step(50), false);
  assert.equal(timers.size, 1);
  const start = ctx.cam.yaw;
  assert.equal(step(660), true);
  assert.equal(wakes(), 1);
  assert.ok(ctx.cam.yaw > start && ctx.cam.yaw - start < 0.001);
  events.pointerdown(down);
  events.pointermove({ ...down, clientX: 45 });
  const dragged = ctx.cam.yaw;
  assert.equal(step(5000), false);
  events.pointerup({ ...down, clientX: 45, type: "pointerup" });
  assert.equal(step(2499), false);
  assert.equal(ctx.cam.yaw, dragged);
  assert.equal(step(20), true);
  assert.equal(fit(), target);
  assert.equal(step(700), true);
  assert.ok(ctx.cam.yaw > dragged);
  events.wheel({ preventDefault() {}, deltaY: 3 });
  assert.equal(step(100), false);
  events.pointerdown(down);
  assert.equal(timers.size, 0);
  events.lostpointercapture(down);
  assert.equal(step(3000), true);
  ctx.cam.yaw = 2 * Math.PI - 0.1;
  assert.ok(Math.abs(ctx.nearestYaw(0) - ctx.cam.yaw) < 0.11);
});

test("one second turns equally at different refresh rates and precision modes stay put", () => {
  for (const hz of [30, 60, 120]) {
    const { ctx, step } = renderedOrbit();
    const yaw = ctx.cam.yaw;
    for (let i = 0; i < hz; i++) assert.equal(step(1000 / hz), true);
    assert.ok(Math.abs(ctx.cam.yaw - yaw - 0.24) < 1e-8);
    const ready = ctx.cur;
    for (const change of [
      { autoRotate: false },
      { reduceMotion: true },
      { view: "message" },
      { view: "front" },
      { view: "top" },
      { guide: true },
      { slice: true },
      { served: true },
    ]) {
      ctx.cur = { ...ready, ...change };
      assert.equal(step(20), false);
    }
    ctx.cur = ready;
    ctx.CAMERA_MODE = true;
    assert.equal(step(20), false);
    ctx.CAMERA_MODE = false;
    ctx.document.hidden = true;
    assert.equal(step(20), false);
    ctx.document.hidden = false;
    ctx.anim.sliceT = 0.45;
    assert.equal(step(20), false);
    assert.ok(Math.abs(ctx.cam.yaw - yaw - 0.24) < 1e-8);
  }
});

test("a portrait drag turns smoothly at a fixed height and framing on every display", () => {
  for (const hz of [30, 60, 120]) {
    const { ctx, events } = renderedOrbit();
    ctx.STUDIO = true;
    ctx.cur = { ...ctx.cur, autoRotate: false, reduceMotion: true };
    ctx.canvas.clientWidth = 360;
    const start = ctx.cam.yaw,
      pitch = ctx.cam.pitch;
    const fit = ctx.cameraTarget(360, 360);
    const down = { pointerId: 4, clientX: 140, clientY: 50 };
    events.pointerdown(down);
    events.pointermove({ ...down, clientX: 240, clientY: 56 });
    events.pointerup({
      ...down,
      clientX: 240,
      clientY: 120,
      type: "pointerup",
    });
    assert.equal(ctx.stepTurn(1 / hz), true);
    assert.ok(ctx.cam.yaw < start && ctx.cam.yaw > start - 1);
    for (let i = 0; i < hz; i++) ctx.stepTurn(1 / hz);
    assert.ok(Math.abs(ctx.cam.yaw - start + 1) < 1e-6);
    assert.equal(ctx.cam.pitch, pitch);
    assert.equal(ctx.cameraTarget(360, 360), fit);
    assert.equal(ctx.stepTurn(1 / hz), false);
    events.pointerdown(down);
    events.pointermove({ ...down, clientX: 240, clientY: 300 });
    events.pointerup({
      ...down,
      clientX: 240,
      clientY: 300,
      type: "pointerup",
    });
    for (let i = 0; i < hz; i++) ctx.stepTurn(1 / hz);
    assert.ok(Math.abs(ctx.cam.pitch - 1.55) < 0.00001);
    assert.ok(Math.abs(ctx.cam.yaw - start + 2) < 0.00001);
    assert.notEqual(ctx.cameraTarget(360, 360), fit);
  }
});
