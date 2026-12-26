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
function setup(enabled = true, preview = false, hosted = false) {
  const previews = [],
    routes = [];
  const state = [],
    posts = [],
    selected = [];
  let index = 0;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "@/config/env": { env: { reviewCheckout: preview } },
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
    "expo-router": {
      router: { navigate: (path) => routes.push(path) },
      useLocalSearchParams: () => ({}),
    },
    "expo-crypto": { randomUUID: () => "request" },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    zod: require("zod"),
    "@/api/client": {
      api: {
        post: async (path, data) => {
          posts.push([path, data]);
          if (preview || hosted)
            return {
              state: "completed",
              payment_url: null,
              self: data.email === null,
            };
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
    "@/components/ui/CampaignDateField": { CampaignDateField: "DateField" },
    "@/components/ui/CompactTabs": { CompactTabs: "Tabs" },
    "@/components/ui/BottomSheet": { BottomSheet: "Sheet" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/auth/AuthProvider": {
      useAuth: () => ({
        customer: { id: "member", email: "owner@example.com" },
      }),
    },
    "../commerce/coupon-wallet": {
      previewMyGift: (...args) => previews.push(args),
      useCouponWallet: () => ({ ready: true, scope: "member" }),
      selectCouponCode: async (...args) => selected.push(args),
    },
    "../commerce/contracts": { money: (v) => "KSh " + v },
    "../commerce/InAppPayment": { InAppPayment: "Payment" },
    "./GiftArtwork": { GiftArtwork: "GiftArtwork", GiftDesigner: "Designer" },
    "@tanstack/react-query": {
      useQueryClient: () => ({ invalidateQueries() {} }),
      useQuery: ({ queryKey }) => ({
        refetch: async () => {},
        data:
          queryKey[0] === "gift-purchases"
            ? {
                enabled,
                preview,
                hosted_preview: hosted,
                scheduling: true,
                purchases: [],
              }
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
      (n) =>
        n.type === type &&
        (type !== "GiftArtwork" || n.props.amount !== undefined) &&
        (!label ||
          n.props.label === label ||
          n.props.accessibilityLabel === label),
    );
    return node?.props;
  }
  get("Pressable").onPress();
  return { get, posts, selected, previews, routes };
}
test("isolated self-gifting requires confirmation and opens Received without payment", async () => {
  const { get, posts } = setup(true, true);
  get("Designer").onChange("ocean-gold-star");
  get("Tabs", "Recipient").onChange("me");
  get("Button", "Preview gift").onPress();
  assert.equal(posts.length, 0);
  get("Button", "Add to my wallet").onPress();
  await settle();
  assert.equal(posts[0][0], "/v1/preview/gift-cards");
  assert.equal(posts[0][1].email, null);
  assert.equal(posts[0][1].gift_style, "ocean-gold-star");
  assert.equal(get("Tabs").value, "received");
  assert.equal(get("Payment"), undefined);
});
test("another local test customer can receive a gift without a payment redirect", async () => {
  const { get, posts } = setup(true, true);
  get("Input", "Recipient email").onChangeText("friend@example.com");
  get("Button", "Preview gift").onPress();
  get("Button", "Send gift").onPress();
  await settle();
  assert.equal(posts[0][1].email, "friend@example.com");
  assert.equal(get("Tabs").value, "sent");
  assert.equal(get("Payment"), undefined);
});
test("Club opens without an existing gift and preview is free even when purchases are paused", () => {
  const { get, posts } = setup(false);
  assert.equal(get("Sheet").visible, true);
  get("Input").onChangeText("recipient@example.com");
  get("Button", "Preview gift").onPress();
  assert.equal(get("Button", "Pay KSh 2500 & send").disabled, true);
  assert.equal(posts.length, 0);
});
test("choosing a greeting and previewing the gift leaves payment untouched", () => {
  const { get, posts } = setup();
  get("Input").onChangeText("recipient@example.com");
  get("Pressable", "Use Birthday message").onPress();
  assert.equal(
    get("Input", "Personal message (optional)").value,
    "Happy birthday! Pick a cake you love.",
  );
  get("Button", "Preview gift").onPress();
  assert.ok(get("Button", "Edit gift"));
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

test("a self-preview sends no credit or payment and opens Home only after the sheet has closed", () => {
  const { get, posts, selected, previews, routes } = setup(false);
  get("Input", "Personal message (optional)").onChangeText("For my birthday");
  get("Designer").onChange("jade-silver-bloom");
  assert.equal(get("Designer").value, "jade-silver-bloom");
  const preview = get("Button", "Send to myself");
  preview.onPress();
  preview.onPress();
  assert.deepEqual(previews, [
    ["member", 2500, "For my birthday", "jade-silver-bloom"],
  ]);
  assert.deepEqual(routes, []);
  get("Sheet").onClosed();
  assert.deepEqual(routes, ["/(tabs)"]);
  assert.deepEqual(posts, []);
  assert.deepEqual(selected, []);
});

test("an own email maps to the isolated wallet or a private preview, never a payment", async () => {
  for (const local of [true, false]) {
    const { get, posts, previews } = setup(true, local);
    get("Input", local ? "Recipient email" : undefined).onChangeText(
      " OWNER@example.com ",
    );
    get("Button", local ? "Preview gift" : "Preview on Home").onPress();
    if (local) {
      get("Button", "Add to my wallet").onPress();
      await settle();
      assert.equal(posts[0][1].email, null);
      assert.equal(posts[0][0], "/v1/preview/gift-cards");
    } else {
      assert.equal(posts.length, 0);
      assert.equal(previews.length, 1);
    }
  }
});

test("scheduled gifts require review and submit the chosen instant", async () => {
  const { get, posts } = setup(true, true);
  get("Tabs", "Recipient").onChange("me");
  get("Tabs", "Gift delivery").onChange("later");
  const when = new Date(Date.now() + 86400000).toISOString();
  get("DateField").onChange(when);
  get("Button", "Preview gift").onPress();
  assert.equal(posts.length, 0);
  get("Button", "Schedule gift").onPress();
  await settle();
  assert.equal(posts[0][1].deliver_at, when);
});

test("shared checkout sends an exact custom amount to a registered account without payment", async () => {
  const { get, posts } = setup(false, false, true);
  get("Input", "Recipient email").onChangeText("friend@example.com");
  for (const invalid of ["", "0", "-50", "2.50", "1e3", "100001"]) {
    get("Input", "Custom amount (KSh)").onChangeText(invalid);
    const button = get("Button", "Preview gift");
    assert.ok(button.disabled);
    button.onPress();
    assert.ok(get("Button", "Preview gift"));
  }
  get("Input", "Custom amount (KSh)").onChangeText("1379");
  get("Button", "Preview gift").onPress();
  assert.equal(posts.length, 0);
  assert.equal(get("GiftArtwork").amount, 1379);
  get("Button", "Send gift").onPress();
  await settle();
  assert.equal(posts[0][0], "/v1/account/gift-cards/preview");
  assert.equal(posts[0][1].kes, 1379);
  assert.equal(posts[0][1].email, "friend@example.com");
  assert.equal(get("Tabs").value, "sent");
  assert.equal(get("Payment"), undefined);
});
