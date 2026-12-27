const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function loadComponent(path, mocks) {
  const jsx = (type, props) => ({ type, props });
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const context = {
    exports: {},
    require: (id) =>
      id === "react/jsx-runtime" ? { jsx, jsxs: jsx } : mocks[id],
  };
  vm.runInNewContext(code, context);
  return context.exports;
}

test("the same milestone survives a stale Live Activity without an expired arrival or retry arrow", () => {
  const { default: render } = loadComponent(
    "src/native/CakeCityOrderActivity.tsx",
    {
      "expo-widgets": { createLiveActivity: (_, layout) => layout },
      "@expo/ui/swift-ui": new Proxy({}, { get: (_, key) => key }),
      "@expo/ui/swift-ui/modifiers": new Proxy(
        {},
        {
          get: (_, key) =>
            key === "Animation"
              ? { easeInOut: () => 1 }
              : (...args) => [key, ...args],
        },
      ),
    },
  );
  const simbaUri = "file:///shared/cake-city-chef-v1.png";
  const confirmation = render(
    {
      stage: "paid",
      fulfilment: "pickup",
      orderNumber: "CC123456",
      statusLabel: "Order confirmed",
      compactLabel: "Confirmed",
      updatedAt: "10:30",
      simbaUri,
    },
    { colorScheme: "dark" },
  );
  for (const area of [
    "compactLeading",
    "minimal",
    "expandedBottom",
    "banner",
  ]) {
    assert.ok(JSON.stringify(confirmation[area]).includes(simbaUri), area);
  }
  assert.match(
    JSON.stringify(confirmation.expandedBottom),
    /Next · In the kitchen/,
  );
  assert.equal(confirmation.compactTrailing.props.children, "Confirmed");
  const stages = [
    ["paid", "delivery", "birthday.cake.fill"],
    ["preparing", "pickup", "oven.fill"],
    ["ready", "pickup", "bag.fill"],
    ["ready", "delivery", "gift.fill"],
    ["out_for_delivery", "delivery", "box.truck.fill"],
    ["completed", "delivery", "checkmark.seal.fill"],
    ["refresh", undefined, "birthday.cake.fill"],
    [undefined, undefined, "birthday.cake.fill"],
  ];
  for (const [stage, fulfilment, symbol] of stages) {
    const props = {
      stage,
      fulfilment,
      statusLabel: "Order confirmed",
      compactLabel: "Confirmed",
      orderNumber: "CC123456",
      updatedAt: "14:52",
      arrivalLabel: "3:15 PM EAT",
    };
    for (const colorScheme of ["light", "dark"]) {
      const live = render(props, { colorScheme, isStale: false });
      const stale = render(props, { colorScheme, isStale: true });
      for (const view of [live, stale]) {
        for (const mode of [
          "compactLeading",
          "minimal",
          "expandedBottom",
          "banner",
        ]) {
          assert.ok(
            JSON.stringify(view[mode]).includes(symbol),
            mode + " " + stage,
          );
        }
        assert.doesNotMatch(JSON.stringify(view), /arrow.clockwise/);
      }
      for (const mode of ["compactLeading", "minimal"]) {
        const badge = stale[mode];
        assert.equal(badge.type, "ZStack");
        const [rim, face, tint, glyph] = badge.props.children;
        assert.equal(rim.type, "Circle");
        assert.ok(rim.props.modifiers[0][1].width <= 23);
        assert.equal(face.type, "Circle");
        assert.equal(tint.type, "Circle");
        assert.equal(glyph.props.systemName, symbol);
        assert.equal(
          glyph.props.color,
          live[mode].props.children.at(-1).props.color,
        );
        assert.ok(badge.props.modifiers[0][1].includes("Cake City"));
      }
      assert.equal(
        stale.compactTrailing.props.children,
        stage === "completed" ? "Done" : props.updatedAt,
      );
      assert.equal(
        JSON.stringify(stale.banner).includes("Last checked"),
        stage !== "completed",
      );
      assert.equal(
        JSON.stringify(live.banner).includes(props.arrivalLabel),
        stage === "out_for_delivery",
      );
      if (stage === "out_for_delivery") {
        assert.equal(live.compactTrailing.props.children, "3:15p");
        assert.ok(JSON.stringify(live.expandedBottom).includes("Stage 4 of 5"));
      }
      assert.ok(!JSON.stringify(stale).includes(props.arrivalLabel));
      const segments = (ui) =>
        (JSON.stringify(ui.expandedBottom).match(/"type":"Capsule"/g) || [])
          .length;
      assert.equal(segments(stale), segments(live));
    }
  }
});

test("small iPhone titles and labels preserve type hierarchy and accessibility", () => {
  for (const density of [2, 3]) {
    const flatten = (style) =>
      Array.isArray(style)
        ? Object.assign({}, ...style.filter(Boolean))
        : style;
    const { Text } = loadComponent("src/components/ui/Typography.tsx", {
      react: { forwardRef: (fn) => fn },
      "react-native": {
        Platform: { OS: "ios" },
        PixelRatio: { get: () => density },
        Text: "Text",
        StyleSheet: { create: (s) => s, flatten },
      },
    });
    for (const fontSize of [18, 19, 20, 22]) {
      const node = Text({
        style: { fontSize, lineHeight: 25, fontWeight: "800" },
        allowFontScaling: true,
      });
      assert.equal(
        flatten(node.props.style).fontFamily,
        "AmericanTypewriter-Bold",
      );
      assert.equal(node.props.allowFontScaling, true);
    }
    const label = flatten(
      Text({ style: { fontSize: 12, letterSpacing: -0.2, fontWeight: "800" } })
        .props.style,
    );
    assert.equal(label.fontWeight, density === 2 ? "700" : "800");
    assert.equal(label.letterSpacing, density === 2 ? 0 : -0.2);
    const explicit = flatten(
      Text({ style: { fontFamily: "System", fontSize: 22 } }).props.style,
    );
    assert.equal(explicit.fontFamily, "System");
  }
});
