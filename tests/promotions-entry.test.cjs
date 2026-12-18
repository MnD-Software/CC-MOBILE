const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");

function entry(query, floating = true) {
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
    "./coupon-wallet": {
      useCouponWallet: () => ({ ready: true, codes: [], scope: "buyer" }),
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

test("Home retains the original floating rewards capsule independently of Club coupons", () => {
  const offers = { data: [{ code: "SAMPLE" }] };
  const home = entry(offers);
  const gradient = home.nodes.find((n) => n.type === "Gradient");
  assert.deepEqual(Array.from(gradient.props.colors), ["#5A1743", "#AC0066"]);
  assert.equal(gradient.props.style.minHeight, 44);
  const action = home.nodes.find((n) => n.type === "Pressable");
  assert.equal(action.props.style({ pressed: false }).borderRadius, 28);
  assert.ok(!entry(offers, false).nodes.some((n) => n.type === "Gradient"));
});
