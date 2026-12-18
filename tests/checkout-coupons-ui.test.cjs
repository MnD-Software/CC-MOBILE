const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function screen(coupons, code = "") {
  const changes = [];
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "./PromotionPreview": { PromotionPreview: "PromotionPreview" },
    react: {
      useState(value) {
        return [value, () => {}];
      },
      useEffect() {},
      useRef(value) {
        return { current: value };
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@tanstack/react-query": { useQuery: () => ({ data: { coupons } }) },
    "react-native": { Pressable: "Checkbox", View: "View" },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Icon" },
    zod: require("zod"),
    "@/api/client": { api: { post: async () => ({ coupons }) } },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/Skeleton": { Skeleton: "Skeleton" },
    "@/components/ui/Input": { Input: "Input" },
    "@/components/ui/Disclosure": { Disclosure: "Disclosure" },
    "@/components/ui/GlossSheen": { GlossSheen: "GlossSheen" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "./coupon-wallet": {
      selectCouponCode: async () => {},
      useCouponWallet: () => ({ codes: [], ready: true }),
    },
    "./contracts": { money: (value) => `KSh ${value}` },
  };
  const context = {
    exports: {},
    require: (name) => {
      assert.ok(modules[name], name);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/CheckoutCoupons.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText,
    context,
  );
  const tree = context.exports.CheckoutCoupons({
    owner: "member-a",
    subtotalMinor: 250000,
    code,
    onChange: (value) => changes.push(value),
  });
  function find(node) {
    if (!node || typeof node !== "object") return null;
    if (node.type === "Checkbox") return node;
    for (const child of [node.props?.children].flat(2)) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  }
  return { checkbox: find(tree), changes, tree };
}
const reward = {
  code: "club-reward",
  amount_minor: 10000,
  minimum_minor: 100000,
  eligible: true,
  remaining_to_minimum_minor: 0,
};
test("an eligible reward is offered without spending it and its checkbox can apply or remove it", () => {
  const offered = screen([reward]);
  assert.equal(offered.changes.length, 0);
  assert.equal(offered.checkbox.props.accessibilityState.checked, false);
  offered.checkbox.props.onPress();
  assert.deepEqual(offered.changes, ["club-reward"]);
  const selected = screen([reward], "club-reward");
  assert.equal(selected.checkbox.props.accessibilityState.checked, true);
  selected.checkbox.props.onPress();
  assert.deepEqual(selected.changes, [""]);
});
test("a reward below the minimum spend is visible but cannot be selected", () => {
  const offered = screen([
    { ...reward, eligible: false, remaining_to_minimum_minor: 50000 },
  ]);
  assert.equal(offered.checkbox.props.disabled, true);
  assert.equal(offered.changes.length, 0);
});

test("an empty offer list still accepts a private code without inventing a coupon", () => {
  const empty = screen([]);
  assert.equal(empty.checkbox, null);
  const entry = empty.tree.props.children.find(
    (child) => child?.type === "Disclosure",
  );
  assert.equal(entry.props.title, "Enter a coupon code");
  entry.props.children.props.onChangeText("PRIVATE");
  assert.deepEqual(empty.changes, ["PRIVATE"]);
});

test("coupon preview shows scope, terms, code and Nairobi expiry without inventing a deadline", () => {
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View" },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Icon" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/LoadingImage": { LoadingImage: "Image" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/features/editorial/content": { mediaSource: (value) => value },
  };
  const context = { exports: {}, require: (name) => modules[name] };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/PromotionPreview.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  function text(node) {
    if (Array.isArray(node)) return node.map(text).join("");
    return typeof node === "string" ? node : textChildren(node);
  }
  function textChildren(node) {
    return node?.props ? text(node.props.children) : "";
  }
  const preview = (offer) => text(context.exports.PromotionPreview({ offer }));
  const compact = text(
    context.exports.PromotionPreview({
      offer: { ...reward, description: "Campaign copy" },
      compact: true,
    }),
  );
  assert.match(compact, /KES 100 off/);
  assert.match(compact, /Min. KES 1,000/);
  assert.doesNotMatch(compact, /club-reward|Campaign copy/);
  const basic = preview(reward);
  assert.match(basic, /KES 100 off/);
  assert.match(basic, /club-reward/);
  assert.doesNotMatch(basic, /Ends|Invalid Date/);
  const delivery = preview({
    ...reward,
    discount_type: "percentage",
    percentage_bps: 1250,
    scope: "delivery",
    first_order_only: true,
    expires_at: "2026-12-18T22:00:00Z",
  });
  assert.match(delivery, /12.5% off delivery/);
  assert.match(delivery, /First order only/);
  assert.match(delivery, /Ends .*19.*2026/);
});
