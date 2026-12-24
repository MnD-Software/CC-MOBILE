const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const script = ts.transpileModule(
  fs.readFileSync("src/features/account/GiftCards.tsx", "utf8"),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;
const settle = () => new Promise((resolve) => setImmediate(resolve));
function setup(enabled = true) {
  const state = [],
    posts = [],
    selected = [];
  let index = 0;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useEffect() {},
      useState(value) {
        const i = index++;
        if (!(i in state)) state[i] = value;
        return [state[i], (v) => (state[i] = v)];
      },
      useRef(value) {
        return (state[index++] ??= { current: value });
      },
    },
    "react-native": { View: "View", Pressable: "Pressable" },
    "expo-router": { useLocalSearchParams: () => ({}) },
    "expo-crypto": { randomUUID: () => "request" },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    zod: require("zod"),
    "@/api/client": {
      api: {
        post: async (path, data) => {
          posts.push([path, data]);
          return {
            payment_url: "https://pay.pesapal.com/pay",
            reference: "GIFT-test",
            state: "pending",
          };
        },
      },
    },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/Commerce": { useToast: () => () => {} },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/Input": { Input: "Input" },
    "@/components/ui/CompactTabs": { CompactTabs: "Tabs" },
    "@/components/ui/BottomSheet": { BottomSheet: "Sheet" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: { id: "member" } }) },
    "../commerce/coupon-wallet": {
      useCouponWallet: () => ({ ready: true, scope: "member" }),
      selectCouponCode: async (...args) => selected.push(args),
    },
    "../commerce/contracts": { money: (v) => "KSh " + v },
    "../commerce/InAppPayment": { InAppPayment: "Payment" },
    "./PinkSimba": { SimbaBadge: "Simba" },
    "@tanstack/react-query": {
      useQuery: ({ queryKey }) => ({
        refetch: async () => {},
        data:
          queryKey[0] === "gift-purchases"
            ? { enabled, purchases: [] }
            : [{ code: "gift-test", amount_minor: 50000 }],
      }),
    },
  };
  const ctx = { exports: {}, require: (id) => modules[id] };
  vm.runInNewContext(script, ctx);
  function flat(n) {
    return Array.isArray(n)
      ? n.flatMap(flat)
      : n?.props
        ? [n, ...flat(n.props.children)]
        : [];
  }
  function get(type, label) {
    index = 0;
    const node = flat(ctx.exports.GiftCards()).find(
      (n) => n.type === type && (!label || n.props.label === label),
    );
    return node?.props;
  }
  get("Pressable").onPress();
  return { get, posts, selected };
}
test("Club opens without an existing gift and preview is free even when purchases are paused", () => {
  const { get, posts } = setup(false);
  assert.equal(get("Sheet").visible, true);
  get("Input").onChangeText("recipient@example.com");
  get("Button", "Preview gift").onPress();
  assert.equal(get("Button", "Pay KSh 2500 & send").disabled, true);
  assert.equal(posts.length, 0);
});
test("pay waits for the sheet to close and repeated presses create one payment", async () => {
  const { get, posts } = setup();
  get("Input").onChangeText("recipient@example.com");
  get("Button", "Preview gift").onPress();
  const pay = get("Button", "Pay KSh 2500 & send");
  pay.onPress();
  pay.onPress();
  await settle();
  assert.equal(posts.length, 1);
  assert.equal(posts[0][1].email, "recipient@example.com");
  assert.equal(get("Payment"), undefined);
  get("Sheet").onClosed();
  assert.equal(get("Payment").url, "https://pay.pesapal.com/pay");
});
test("received cards use the signed-in customer's checkout wallet", async () => {
  const { get, selected } = setup();
  get("Tabs").onChange("received");
  get("Button", "Use at checkout").onPress();
  await settle();
  assert.deepEqual(selected, [["member", "gift-test"]]);
});
