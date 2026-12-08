require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {
  tierPlan,
  maxTiers,
  servings,
  numberCandleDigit,
  decorScene,
  decorKind,
  ON_CAKE,
  parseSpec,
  paletteColours,
  specSummary,
  sizeLabel,
} = require("../src/features/studio/diy-spec.ts");
const {
  cakeScene,
  cakeSceneConfig,
  sceneJson,
} = require("../src/features/studio/cake-scene.ts");
const { lineKey } = require("../src/features/commerce/contracts.ts");
const { appendBagBundle } = require("../src/features/commerce/bag-bundle.ts");

const SPEC = {
  shape: "round",
  icing: "soft",
  border: "rosettes",
  tiers: [{ colour: "#F7B6D2" }, { colour: "#FFFFFF" }],
  accent: "#FFFFFF",
  topper_text: "",
  number: "",
  extras: [],
};

test("tier sizes match the kitchen plan calculated by the server", () => {
  // Same values as backend/tests/test_diy_spec.py.
  assert.deepEqual(tierPlan(2, 1, "round"), [
    { kg: 2, width_cm: 26, height_cm: 10 },
  ]);
  assert.deepEqual(tierPlan(2, 2, "round"), [
    { kg: 1.3, width_cm: 22, height_cm: 9 },
    { kg: 0.7, width_cm: 16, height_cm: 9 },
  ]);
  assert.deepEqual(
    tierPlan(3, 3, "round").map((t) => t.width_cm),
    [23, 19, 14],
  );
  assert.deepEqual(
    tierPlan(3, 3, "square").map((t) => t.width_cm),
    [21, 16, 12],
  );
  assert.deepEqual(tierPlan(10, 3, "round")[0], {
    kg: 5,
    width_cm: 40,
    height_cm: 11,
  });
  // A bigger cake really is bigger.
  assert.ok(
    tierPlan(5, 1, "round")[0].width_cm > tierPlan(2, 1, "round")[0].width_cm,
  );
  assert.equal(
    sizeLabel(tierPlan(2, 1, "square")[0], "square"),
    "23 cm square",
  );
});

test("tiers are limited to three and need enough weight", () => {
  assert.equal(maxTiers(null), 1);
  assert.equal(maxTiers(1.5), 1);
  assert.equal(maxTiers(2), 1);
  assert.equal(maxTiers(2.5), 1);
  assert.equal(maxTiers(2.99), 1);
  assert.equal(maxTiers(3), 2);
  assert.equal(maxTiers(3.99), 2);
  assert.equal(maxTiers(4), 3);
  assert.equal(maxTiers(20), 3);
  assert.equal(servings(2, [{ value: "2-5kg-serves-25" }]), 25);
  assert.equal(servings(3, [{ value: "Egg" }]), 30);
});

test("extras map to what the 3D cake shows and what goes on the cake", () => {
  assert.equal(
    numberCandleDigit({
      name: "Number Candles",
      image: "https://x.test/wp-content/uploads/2024/10/7.jpg?fit=520%2C520",
    }),
    "7",
  );
  assert.equal(
    numberCandleDigit({
      name: "Number Candles",
      image: "https://x.test/No-topper.jpg",
    }),
    null,
  );
  assert.equal(
    numberCandleDigit({ name: "Party Plates", image: "https://x.test/1.jpg" }),
    null,
  );
  const scene = decorScene([
    { name: "Sparkling Candles" },
    { name: "Long Candles" },
    { name: "Customized Topper" },
    { name: "Party Ballons" },
    { name: "Flower Musical Candel" },
  ]);
  assert.deepEqual(scene, {
    candleStyle: "sparkler",
    flower: true,
    topper: true,
    sprinkles: false,
    balloons: true,
  });
  assert.equal(ON_CAKE.has(decorKind("Party Ballons")), false);
  assert.equal(ON_CAKE.has(decorKind("Birthday Custom Toppers")), true);
});

test("build sheets are validated before the kitchen trusts them", () => {
  assert.deepEqual(parseSpec(SPEC), SPEC);
  assert.equal(parseSpec({ ...SPEC, icing: "hard" }), null);
  assert.equal(
    parseSpec({ ...SPEC, tiers: Array(4).fill({ colour: "#FFFFFF" }) }),
    null,
  );
  assert.equal(parseSpec({ ...SPEC, tiers: [{ colour: "red" }] }), null);
  assert.equal(parseSpec("broken"), null);
  assert.deepEqual(paletteColours(["#1", "#2", "#3"], 2), ["#1", "#3"]);
  assert.equal(
    specSummary(SPEC),
    "Round · 2 tiers · Soft icing · Piped rosettes",
  );
});

test("3D config follows shape, tiers, icing and extras safely", () => {
  const config = cakeSceneConfig({
    colour: "#FFFFFF",
    message: "",
    candles: false,
    reduceMotion: true,
    sizeKg: 3,
    shape: "square",
    icing: "hard",
    border: "rosettes",
    tierColours: ["#F7B6D2", "</script>", "#CBB8E9", "#000000"],
    digits: "2a1b9",
    topper: "x".repeat(40),
    candleStyle: "fireworks",
  });
  assert.equal(config.shape, "square");
  // Rosettes are piped cream, so fondant falls back to pearls.
  assert.equal(config.border, "pearls");
  assert.equal(config.tiers.length, 3);
  assert.deepEqual(
    config.tiers.map((t) => t.w),
    tierPlan(3, 3, "square").map((t) => t.width_cm),
  );
  assert.equal(config.tiers[1].colour, "#FFFFFF");
  assert.equal(config.digits, "219");
  assert.equal(config.topper.length, 24);
  assert.equal(config.candleStyle, null);
  assert.deepEqual(JSON.parse(sceneJson(config)), config);
  const html = cakeScene({
    colour: "#F7B6D2",
    message: "Happy Birthday",
    candles: false,
    reduceMotion: false,
    sizeKg: 10,
    tierColours: ["#2F4A8A", "#B7D5F2", "#FFFFFF"],
    icing: "hard",
    border: "ribbon",
    candleStyle: "sparkler",
    digits: "40",
    topper: "Happy 40th",
    flower: true,
    balloons: true,
    guide: true,
    view: "top",
    slice: true,
  });
  const script = html.slice(
    html.indexOf("<script>") + 8,
    html.lastIndexOf("</script>"),
  );
  assert.doesNotThrow(() => new vm.Script(script));
  assert.doesNotMatch(html, /https?:\/\//);
});

test("two different DIY designs of the same cake stay separate in the bag", () => {
  const cake = (spec, colour = "#F7B6D2") => {
    const selection = {
      size: "2kg",
      message: "",
      add_ons: [],
      variation_id: 13,
      design_colour: colour,
      design_spec: spec,
    };
    return {
      key: lineKey("cake", selection),
      slug: "cake",
      name: "Cake",
      image: null,
      quantity: 1,
      price: 3500,
      selection,
    };
  };
  const bag = appendBagBundle(
    [],
    [cake(SPEC), cake({ ...SPEC, shape: "square" })],
  );
  assert.equal(bag.length, 2);
  assert.equal(bag[1].selection.design_spec.shape, "square");
  // Plain shop cakes keep their existing keys.
  assert.equal(
    lineKey("cake", { size: "1kg", message: "", add_ons: [] }),
    JSON.stringify(["cake", "1kg", "", [], null, [], null]),
  );
});
