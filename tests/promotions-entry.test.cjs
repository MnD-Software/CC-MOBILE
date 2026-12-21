const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");

function entry(query, floating = true, selected, changes = []) {
  const routes = [],
    jsx = (type, props) => ({ type, props });
  const modules = {
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    react: { useState: (initial) => [initial, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", Pressable: "Pressable" },
    "expo-router": { router: { push: (path) => routes.push(path) } },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34 }),
    },
    "@tanstack/react-query": { useQuery: () => query },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/theme/tokens": { tokens: { shadow: { floating: {} } } },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: { id: "buyer" } }) },
    "@/design/useScreenActive": { useScreenActive: () => true },
    "@/components/ui/Commerce": { useToast: () => () => {} },
    "./PromotionPreview": { WalletCouponTicket: "WalletCouponTicket" },
    "@/components/ui/ClubArtwork": { ClubArtwork: "ClubArtwork" },
    "@/features/account/PinkSimba": { SimbaBadge: "SimbaBadge" },
    "@/components/ui/Typography": { Text: "Text" },
    "./coupon-wallet": {
      saveCouponCode: async (...args) => changes.push(args),
      selectCouponCode: async (...args) => changes.push(args),
      useCouponWallet: () => ({
        ready: true,
        codes: [],
        scope: "buyer",
        selected,
      }),
    },
    zod: require("zod"),
  };
  const context = { exports: {}, require: (name) => modules[name] ?? {} };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/PromotionsShelf.tsx", "utf8"),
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
  const tree = context.exports.PromotionsShelf({ floating });
  function all(node) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap(all);
    return [node, ...all(node.props?.children)];
  }
  return { tree, nodes: all(tree), routes };
}

test("wallet tickets apply and remove the selected code from both Club and Home", () => {
  for (const floating of [false, true]) {
    const changes = [];
    const { nodes } = entry(
      { data: [{ code: "FIRST" }, { code: "SECOND" }] },
      floating,
      "FIRST",
      changes,
    );
    const actions = nodes.filter(
      (node) => node.props?.accessibilityRole === "checkbox",
    );
    assert.equal(actions.length, 2);
    for (const [index, action] of actions.entries()) {
      assert.equal(action.props.children.type, "WalletCouponTicket");
      assert.equal(action.props.children.props.selected, index === 0);
      assert.equal(action.props.accessibilityState.checked, index === 0);
      action.props.onPress();
    }
    assert.deepEqual(changes, [
      ["buyer", null],
      ["buyer", "SECOND", true],
    ]);
  }
});

test("Home uses the gift mascot and keeps offer counts separate from Club", () => {
  const { nodes } = entry({ data: [{ code: "A" }, { code: "B" }] });
  assert.ok(
    nodes.some((n) => n.type === "SimbaBadge" && n.props.kind === "rewards"),
  );
  assert.ok(nodes.some((n) => n.type === "Text" && n.props.children === 2));
  assert.ok(
    !entry({ data: [{ code: "A" }] }, false).nodes.some(
      (n) => n.type === "SimbaBadge",
    ),
  );
});
test("floating rewards stay reachable while offers load, fail or are empty", () => {
  for (const query of [{ isPending: true }, { isError: true }, { data: [] }]) {
    const r = entry(query);
    assert.ok(
      r.nodes.some((node) => node.props?.testID === "floating-rewards"),
    );
    const action = r.nodes.find((node) => node.type === "Pressable");
    assert.equal(action.props.accessibilityLabel, "Your rewards and Club card");
  }
});
test("empty floating rewards open Club while the empty inline coupon shelf stays hidden", () => {
  const r = entry({ data: [] });
  r.nodes.find((node) => node.type === "Pressable").props.onPress();
  assert.deepEqual(r.routes, ["/loyalty"]);
  assert.equal(entry({ data: [] }, false).tree, null);
});

test("Home shows a compact Simba rewards capsule independently of Club coupons", () => {
  const offers = { data: [{ code: "SAMPLE" }] };
  const home = entry(offers);
  const gradient = home.nodes.find((n) => n.type === "Gradient");
  assert.deepEqual(Array.from(gradient.props.colors), [
    "#84084E",
    "#BD0569",
    "#D81677",
  ]);
  assert.equal(gradient.props.style.minHeight, 46);
  const action = home.nodes.find((n) => n.type === "Pressable");
  assert.equal(action.props.style({ pressed: false }).borderRadius, 26);
  assert.ok(!entry(offers, false).nodes.some((n) => n.type === "Gradient"));
});

test("the Club coupon card counts live offers and reports checkout selection", () => {
  const offers = {
    data: [
      { code: "FIRST" },
      { code: "SECOND" },
      { code: "OLD", expires_at: "2020-01-01" },
    ],
  };
  const { nodes } = entry(offers, false, "SECOND");
  assert.ok(
    nodes.some((n) => n.type === "ClubArtwork" && n.props.motif === "coupon"),
  );
  const labels = nodes
    .filter((n) => n.type === "Text")
    .map((n) => n.props.children);
  assert.deepEqual(labels, ["My coupons", "Selected for checkout", 2]);
  assert.ok(
    entry(offers, false, "OLD").nodes.some(
      (n) => n.props?.children === "Available at checkout",
    ),
  );
});
