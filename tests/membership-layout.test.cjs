const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const { test } = require("node:test");
const assert = require("node:assert/strict");
require("./register.cjs");
const {
  clubLayout,
  membershipCardPalette,
  membershipPalette,
  memberBarcode,
  barcodeModules,
  barcodeBars,
} = require("../src/features/account/member-card.ts");

test("compact Gold cards keep the logo centred and use less vertical space", () => {
  const render = cardComponent("MembershipCard", "ClubCardHeader", {
    PixelRatio: { get: () => 2 },
    logo: "logo",
  });
  const sizes = [
    [320, 568],
    [360, 640],
    [375, 812],
    [390, 844],
    [412, 915],
    [430, 932],
  ];
  let previous = 0;
  for (const [width, height] of sizes) {
    const layout = clubLayout(width, height);
    const header = render({
      tier: "Gold",
      ink: "#49330D",
      rewards: 2,
      logoWidth: layout.logoWidth,
      countOnly: layout.tight,
    });
    const [left, mark, right] = header.children;
    assert.deepEqual(left.props.style[0], right.props.style[0]);
    assert.equal(mark.props.style.width, layout.logoWidth);
    assert.equal(
      right.children[0].children.at(-1).children.join(""),
      layout.tight ? "2" : "2 rewards",
    );
    assert.ok(layout.minHeight >= previous && layout.minHeight < 200);
    assert.ok(layout.barcodeHeight >= 58);
    assert.ok(layout.points >= 18 && layout.points <= 22);
    assert.ok(layout.logoWidth >= 48 && layout.logoWidth <= 68);
    if (width === 430) assert.equal(layout.logoWidth, 68);
    assert.ok(layout.medal >= 21 && layout.medal <= 24);
    if (width < 390) assert.ok(layout.points <= 22 && layout.logoWidth < 60);
    previous = layout.minHeight;
  }
});

test("Android resets stop positions every time the member changes card colour", () => {
  let positions = null;
  for (const tier of [
    "Gold",
    "Silver",
    "Gold",
    "Diamond",
    "Platinum",
    "Gold",
  ]) {
    const palette = membershipCardPalette(tier, "android", false);
    // The native gradient retains the previous locations when omitted.
    positions = palette.locations ?? positions;
    assert.equal(positions.length, palette.gradient.length);
    assert.equal(positions.length, tier === "Gold" ? 9 : 3);
  }
});
test("grouped barcode bars preserve every module and both quiet zones", () => {
  const modules = barcodeModules(
    memberBarcode("01234567-89ab-cdef-0123-456789abcdef"),
  );
  const bars = barcodeBars(modules);
  const restored = Array(modules.length).fill("0");
  for (const { start, length } of bars)
    restored.fill("1", start, start + length);
  assert.equal(restored.join(""), modules);
  assert.ok(bars.length < modules.length / 2);
});

function cardComponent(file, name, mocks) {
  const source = fs.readFileSync(
    "src/features/account/" + file + ".tsx",
    "utf8",
  );
  const tree = ts.createSourceFile(
    file + ".tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fn = tree.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  const js = ts.transpileModule(fn.getText(tree), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      jsxFactory: "element",
    },
  }).outputText;
  return vm.runInNewContext(js + "\n" + name, {
    exports: {},
    View: "View",
    Image: "Image",
    Text: "Text",
    Ionicons: "Ionicons",
    LinearGradient: "LinearGradient",
    element: (type, props, ...children) => ({
      type,
      props,
      children: children.flat(),
    }),
    ...mocks,
  });
}

test("Club centres the original 68 by 49 engraving between equal width columns", () => {
  const render = cardComponent("MembershipCard", "ClubCardHeader", {
    StyleSheet: { hairlineWidth: 1 / 3 },
    PixelRatio: { get: () => 3 },
    logo: "logo",
  });
  for (const ink of ["#FFFFFF", "#271925"]) {
    const tier = ink === "#FFFFFF" ? "Platinum" : "Gold";
    const mark = render({ ink, tier, rewards: 2 });
    assert.equal(mark.props.style.flexDirection, "row");
    const [left, group, right] = mark.children;
    assert.equal(left.props.style[0].flex, 1);
    assert.deepEqual(left.props.style[0], right.props.style[0]);
    assert.equal(group.props.accessibilityLabel, "Cake City");
    assert.equal(group.props.style.width, 68);
    assert.equal(group.props.style.height, 49);
    assert.equal(group.props.pointerEvents, "none");
    assert.equal(group.children.length, 3);
    assert.ok(
      group.children.every(
        (image) =>
          image.props.contentFit === "contain" && image.props.source === "logo",
      ),
    );
    const face = group.children.at(-1).props;
    assert.equal(face.tintColor, ink);
    assert.equal(face.style.opacity, 1);
    assert.equal(face.style.position, "relative");
    const [backLeft, backMark, backRight] = render({
      ink,
      tier,
      scan: true,
      logoWidth: 36,
    }).children;
    assert.deepEqual(backLeft.props.style[0], backRight.props.style[0]);
    assert.equal(backMark.children.at(-1).props.source, "logo");
    assert.equal(backMark.props.style.width, 36);
    assert.equal(
      backRight.children[0].children.at(-1).children[0],
      "Scan at the till",
    );
    assert.equal(left.children.at(-1).children[0], tier);
    assert.equal(
      right.children[0].children.at(-1).children.join(""),
      "2 rewards",
    );
    assert.equal(
      render({ ink, tier, rewards: 0 }).children[2].children.filter(Boolean)
        .length,
      0,
    );
  }
});

test("Club medals balance across rows as the available width and text scale change", () => {
  let width, scale;
  const render = cardComponent("ClubJourney", "CardMilestones", {
    useState: () => [width, () => {}],
    useWindowDimensions: () => ({ fontScale: scale }),
    badgeStyles: {},
    symbols: {},
    membershipPalette: () => ({ gradient: ["a", "b", "c"] }),
  });
  const levels = ["Bronze", "Silver", "Gold", "Diamond", "Platinum"].map(
    (name, index) => ({ name, remaining: index }),
  );
  for (const [available, fontScale, columns] of [
    [280, 1, 5],
    [240, 1, 3],
    [360, 2, 3],
    [215, 2, 2],
  ]) {
    width = available;
    scale = fontScale;
    const row = render({ levels, tier: "Bronze" });
    assert.equal(row.children.length, 5);
    for (const medal of row.children) {
      const basis = medal.props.style.at(-1).flexBasis;
      assert.equal(Math.floor(width / basis), columns);
      assert.ok(basis >= 50 * scale);
    }
  }
});

test("Club tools wrap on compact screens, open the correct sheet and keep appearance available without points", () => {
  let active = null,
    fontScale = 1;
  const modules = {
    "react/jsx-runtime": {
      jsx: (type, props) => ({ type, props }),
      jsxs: (type, props) => ({ type, props }),
    },
    "react-native": {
      useWindowDimensions: () => ({ fontScale }),
      View: "View",
      Pressable: "Pressable",
    },
    react: {
      useState: () => [
        active,
        (next) => {
          active = next;
        },
      ],
    },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "./ClubAppearance": { ClubAppearanceControl: "Appearance" },
    "@/components/ui/ClubArtwork": { ClubArtwork: "ClubArtwork" },
  };
  const ctx = { exports: {}, require: (id) => modules[id] ?? {} };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/account/ClubTools.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    ctx,
  );
  function render(children = "points detail") {
    const [wallet, row, sheet] = ctx.exports.ClubTools({
      couponWallet: "coupons",
      children,
    }).props.children;
    assert.equal(wallet, "coupons");
    assert.equal(row.props.style.flexWrap, "wrap");
    const tiles = row.props.children.filter(Boolean);
    return {
      tiles,
      sheet: sheet.props,
      needed:
        row.props.style.gap +
        2 * tiles[0].props.style({ pressed: false }).flexBasis,
    };
  }
  assert.ok(render().needed <= 358 && render().needed > 288);
  fontScale = 1.6;
  assert.ok(render().needed > 398);
  render().tiles[0].props.onPress();
  assert.equal(render().sheet.children, "points detail");
  render().sheet.onClose();
  assert.equal(render().sheet.visible, false);
  const fallback = render(null);
  assert.equal(fallback.tiles.length, 1);
  const artwork =
    fallback.tiles[0].props.children[0].props.children.props.children;
  assert.equal(artwork.type, "ClubArtwork");
  assert.equal(artwork.props.motif, "appearance");
  fallback.tiles[0].props.onPress();
  assert.equal(render(null).sheet.children.type, "Appearance");
});

test("reward perforation cannot stretch a ticket to the scroll content height", () => {
  const RewardTicket = cardComponent(
    "../../components/ui/RewardTicket",
    "RewardTicket",
    {},
  );
  const render = cardComponent("ClubRewardTicket", "ClubRewardTicket", {
    RewardTicket,
    Pressable: "Pressable",
    useTheme: () => ({ colors: { background: "#fff" } }),
    money: (value) => "KSh " + value,
  });
  for (const remaining of [0, 7]) {
    let opened = false;
    const ticket = render({
      remaining,
      value: 168,
      paused: false,
      onPress: () => {
        opened = true;
      },
    });
    const face = ticket.children[0];
    assert.equal(face.type, RewardTicket);
    assert.equal(face.props.value, "KSh 168 off");
    const [details, stub] = RewardTicket(face.props).children;
    const [compactDetails, compactStub] = RewardTicket({
      ...face.props,
      compact: true,
    }).children;
    assert.ok(
      compactDetails.props.style.paddingVertical <
        details.props.style.paddingVertical,
    );
    assert.ok(compactStub.props.style.minWidth < stub.props.style.minWidth);
    assert.equal(compactDetails.props.style.height, undefined);
    assert.equal(details.props.style.flex, 1);
    const perforation = stub.children.find(
      (node) => node.props.style.borderStyle === "dashed",
    );
    assert.equal(perforation.props.style.position, "absolute");
    assert.equal(perforation.props.style.height, undefined);
    assert.equal(perforation.props.style.top, perforation.props.style.bottom);
    assert.equal(stub.props.style.justifyContent, "center");
    assert.match(
      ticket.props.accessibilityLabel,
      remaining ? /Browse cakes/ : /Review reward/,
    );
    ticket.props.onPress();
    assert.equal(opened, true);
  }
});

test("membership reverse face cannot show through before the card turns over", () => {
  const source = ts.createSourceFile(
    "MembershipCard.tsx",
    fs.readFileSync("src/features/account/MembershipCard.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const configurations = [];
  function visit(node) {
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === "opacity" &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText(source) === "turn.interpolate"
    ) {
      const code = ts.transpileModule(
        "globalThis.value = " + node.initializer.arguments[0].getText(source),
        { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
      ).outputText;
      const context = {};
      vm.runInNewContext(code, context);
      configurations.push(context.value);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.equal(configurations.length, 2);
  function opacity(config, progress) {
    const { inputRange: input, outputRange: output } = config;
    for (let index = 1; index < input.length; index++) {
      if (progress <= input[index])
        return (
          output[index - 1] +
          ((output[index] - output[index - 1]) *
            (progress - input[index - 1])) /
            (input[index] - input[index - 1])
        );
    }
    return output.at(-1);
  }
  const [front, back] = configurations;
  assert.equal(opacity(front, 0), 1);
  assert.equal(opacity(back, 0), 0);
  assert.equal(opacity(front, 1), 0);
  assert.equal(opacity(back, 1), 1);
  for (let step = 0; step <= 1000; step++)
    assert.ok(
      opacity(front, step / 1000) === 0 || opacity(back, step / 1000) === 0,
      "only one face can be visible during the spin",
    );
});
test("membership measures natural content without a growing minimum-height feedback loop", () => {
  const source = ts.createSourceFile(
    "MembershipCard.tsx",
    fs.readFileSync("src/features/account/MembershipCard.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let handler;
  const sides = [];
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "measureFace" &&
      node.initializer
    )
      handler = node.initializer;
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(source) === "onLayout" &&
      node.initializer?.expression &&
      node.initializer.expression.getText(source).startsWith("measureFace(")
    ) {
      const element = node.parent.parent;
      assert.equal(
        element.tagName.getText(source),
        "View",
        "measure content, not the gradient surface",
      );
      assert.ok(element.getText(source).includes("membership-"));
      assert.ok(!element.getText(source).includes("minHeight"));
      sides.push(node.initializer.expression.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.deepEqual(sides, ["front", "back"]);
  assert.ok(handler);
  for (const side of sides) {
    const pending = [];
    const context = {
      setFaceHeights: (updater) => pending.push(updater),
      verticalPadding: 9,
      Math,
      Number,
    };
    vm.createContext(context);
    const js = ts.transpileModule(
      "const handler = " + handler.getText(source) + ";",
      { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
    ).outputText;
    vm.runInContext(js + "globalThis.handle=handler;", context);
    const event = { nativeEvent: { layout: { height: 347.2 } } };
    context.handle(side)(event);
    event.nativeEvent = null; // React Native recycles the event after dispatch.
    assert.equal(pending.length, 1);
    const first = pending[0]({ front: 220, back: 220 });
    assert.equal(first[side], 368);
    let current = first;
    for (let change = 0; change < 100; change++) current = pending[0](current);
    assert.equal(
      current,
      first,
      "colour-only renders must not keep increasing height",
    );
    assert.equal(
      pending[0]({ ...first, [side]: 700 })[side],
      368,
      "card can shrink after a narrower layout or larger text is removed",
    );
  }
});

test("Club turns once per tap, settles before another flip and respects Reduce Motion", () => {
  const turns = [],
    hooks = [];
  let index,
    reduced = false;
  const render = cardComponent("MembershipCard", "MembershipCard", {
    ...require("../src/features/account/member-card.ts"),
    Platform: { OS: "android" },
    PixelRatio: { get: () => 3 },
    StyleSheet: { hairlineWidth: 1 / 3 },
    useWindowDimensions: () => ({ width: 360, height: 740, fontScale: 1 }),
    useTheme: () => ({}),
    useMotionAccessibilityPreference: () => ({
      reduceMotion: reduced,
    }),
    useMemo: (fn) => fn(),
    useEffect: () => {},
    useState(initial) {
      const i = index++;
      return [
        (hooks[i] ??= initial),
        (value) => {
          hooks[i] = value;
        },
      ];
    },
    useRef: (current) => (hooks[index++] ??= { current }),
    money: String,
    Pressable: "button",
    ClubCardHeader: "header",
    CardFiligree: "art",
    CardReflection: "shine",
    MilestoneProgressBar: "progress",
    CardMilestones: "medals",
    Easing: { inOut: (fn) => fn },
    Animated: {
      View: "face",
      Value: class {
        interpolate(range) {
          return range;
        }
        setValue(v) {
          this.value = v;
        }
      },
      timing: (value, options) => ({
        start(finish) {
          turns.push({ value, options, finish });
        },
      }),
    },
  });
  function card() {
    index = 0;
    return render({
      id: "01234567-89ab-cdef-0123-456789abcdef",
      name: "Test",
      tier: "Gold",
      points: 50,
      pointValue: 1,
      rewards: 0,
    }).children[0];
  }
  const lights = () =>
    card().children.map(
      (face) =>
        face.children[0].children.find((child) => child.type === "shine").props
          .active,
    );
  assert.deepEqual(Array.from(lights()), [true, false]);
  card().props.onPress();
  card().props.onPress();
  assert.equal(turns.length, 1);
  assert.equal(turns[0].options.duration, 480);
  assert.equal(turns[0].options.useNativeDriver, true);
  assert.equal(turns[0].options.toValue, 1);
  assert.deepEqual(Array.from(lights()), [false, false]);
  turns[0].finish({ finished: true });
  assert.deepEqual(Array.from(lights()), [false, true]);
  card().props.onPress();
  assert.equal(turns[1].options.toValue, 0);
  turns[1].finish({ finished: true });
  reduced = true;
  card().props.onPress();
  assert.equal(turns.length, 2);
  assert.equal(turns[0].value.value, 1);
});

test("issued rewards and Club artwork use valid characters and bundled icons", () => {
  const source = fs.readFileSync(
    "src/features/account/MembershipCard.tsx",
    "utf8",
  );
  assert.equal(source.includes(String.fromCharCode(0xfffd)), false);
  const glyphs = require("@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json");
  for (const [, name] of source.matchAll(/<Ionicons\s+name="([^"]+)"/g))
    assert.ok(glyphs[name], name);
});

test("locked, current and earned medals keep each tier's own colours", () => {
  const render = cardComponent("ClubJourney", "CardMilestones", {
    useState: () => [300, () => {}],
    useWindowDimensions: () => ({ fontScale: 1 }),
    badgeStyles: {},
    symbols: { gold: "star" },
    membershipPalette,
    StyleSheet: { hairlineWidth: 0.5 },
  });
  for (const name of ["Bronze", "Silver", "Gold", "Diamond", "Platinum"]) {
    for (const state of ["locked", "current", "unlocked"]) {
      const row = render({
        levels: [{ name, remaining: state === "locked" ? 2 : 0 }],
        tier: state === "current" ? name : "other",
        ink: "#123456",
        surface: "#FFF",
        muted: "#333",
      });
      const medal = row.children[0];
      const [coin, status] = medal.children[0].children;
      const { gradient, ink } = membershipPalette(name);
      assert.equal(coin.type, "LinearGradient");
      assert.deepEqual(Array.from(coin.props.colors), [
        gradient[1],
        gradient[0],
        gradient[2],
        gradient[1],
      ]);
      assert.equal(coin.children[0].children[0].props.color, ink);
      assert.ok(medal.props.accessibilityLabel.includes(state));
      if (state === "current") assert.equal(status, null);
      else
        assert.equal(
          status.children[0].props.name,
          state === "locked" ? "lock-closed" : "checkmark",
        );
    }
  }
});
