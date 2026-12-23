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
