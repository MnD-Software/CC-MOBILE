require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { randomUUID } = require("node:crypto");
const z = require("zod").z;
const pause = () => new Promise((resolve) => setImmediate(resolve));
function checkout(optionOverrides = {}, queryState = {}, recovered = null) {
  const states = [],
    refs = [],
    deps = [],
    effects = [],
    calls = [],
    saved = new Map();
  let cursor = 0,
    tree,
    creation = 0,
    starts = 0;
  const order = recovered || {
    reference: "APP-RECOVERED",
    status: "awaiting_payment",
    environment: "live",
    payment_state: "not_started",
    paid_at: null,
    total_minor: 250000,
    snapshot: { lines: [] },
  };
  if (recovered)
    saved.set(
      "cakecity.app-checkout.buyer",
      JSON.stringify({
        owner: "buyer",
        reference: recovered.reference,
        attempt: {
          quote_id: randomUUID(),
          key: randomUUID(),
          fingerprint: "old",
        },
      }),
    );
  const options = {
    pickup_enabled: true,
    pickup_instructions: "Collect from your selected branch",
    distance_delivery: {
      enabled: false,
      pickup_stores: [
        { id: "branch", name: "Branch collection", address: "Branch address" },
      ],
    },
    delivery_zones: [],
    ...optionOverrides,
  };
  const react = {
    useState: (initial) => {
      const i = cursor++;
      if (!(i in states)) states[i] = initial;
      return [
        states[i],
        (v) => {
          states[i] = typeof v === "function" ? v(states[i]) : v;
        },
      ];
    },
    useRef: (v) => {
      const i = cursor++;
      return refs[i] ?? (refs[i] = { current: v });
    },
    useEffect: (fn, next) => {
      const i = cursor++;
      if (!deps[i] || next.some((v, j) => v !== deps[i][j])) {
        deps[i] = next;
        effects.push(fn);
      }
    },
  };
  const bag = {
    settled: recovered?.paid_at ? [recovered.reference] : [],
    lines: [
      {
        key: "cake",
        product_id: 12,
        name: "Cake",
        slug: "cake",
        quantity: 1,
        price: 2500,
        selection: { size: "1kg", message: "", add_ons: [] },
      },
    ],
    settle: async () => {},
  };
  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }
  const api = {
    post: async (path, body, config) => {
      calls.push({ path, body, config });
      if (path === "/v1/app-checkout/quote")
        return {
          id: randomUUID(),
          total_minor: body.coupon_code ? 240000 : 250000,
          subtotal_minor: 250000,
          delivery_minor: 0,
          discount_minor: body.coupon_code ? 10000 : 0,
          tax_minor: 0,
        };
      if (path === "/v1/app-orders") {
        if (++creation === 1) throw Error("Response lost");
        return order;
      }
      throw Error(path);
    },
    get: async () => ({ order: null }),
  };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "./api": { customerApi: { addresses: async () => [] } },
    "./checkout-options": {
      useCheckoutOptions: () => modules["@tanstack/react-query"].useQuery(),
    },
    "./cake-plan": require("../src/features/commerce/cake-plan.ts"),
    "@/design/haptics": { performHaptic() {} },
    "@/components/storefront/GlassSurface": { GlassSurface: "View" },
    "./preparation": require("../src/features/commerce/preparation.ts"),
    "@/features/experience/FulfilmentSlots": {
      FulfilmentSlots: "FulfilmentSlots",
    },
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Platform: { OS: "android" },
      View: "View",
      StyleSheet: { create: (v) => v },
    },
    "@/components/ui/InteractionMotion": { SquashSwitch: "Switch" },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Icon" },
    "expo-image": { Image: "Image" },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "expo-router": { router: { push() {}, replace() {} } },
    "expo-crypto": {
      randomUUID,
      CryptoDigestAlgorithm: { SHA256: "sha256" },
      digestStringAsync: async (algorithm, value) =>
        require("node:crypto")
          .createHash(algorithm)
          .update(value)
          .digest("hex"),
    },
    "@/design/useScreenActive": { useScreenActive: () => false },
    "@/config/env": { env: { reviewCheckout: false } },
    "@tanstack/react-query": {
      useQuery: () => ({
        data: options,
        isPending: false,
        isError: false,
        ...queryState,
      }),
    },
    zod: { z },
    "@/api/client": { api, ApiError },
    "@/auth/AuthProvider": {
      useAuth: () => ({
        customer: {
          id: "buyer",
          first_name: "Test",
          last_name: "Buyer",
          email: "buyer@example.com",
          phone: "0712345678",
        },
      }),
    },
    "@/auth/secure-storage": {
      getStorageItem: async (k) => saved.get(k) || null,
      setStorageItem: async (k, v) => saved.set(k, v),
      deleteStorageItem: async (k) => saved.delete(k),
    },
    "./app-orders": {
      appOrderSchema: z.any(),
      appOrders: {
        start: async () => {
          starts++;
          return order;
        },
        detail: async () => order,
      },
    },
    "./billing-profile": {
      loadBillingProfile: async () => null,
      validateBillingProfile: (b) => b,
      saveBillingProfile: async () => {},
    },
    "./store": { useBag: (f) => f(bag) },
    "./contracts": { money: (v) => `KES ${v}` },
    "./checkout-success": {
      isVerifiedPayment: (o) =>
        o.payment_state === "completed" && !!o.paid_at && o.total_minor > 0,
    },
    "./usePaymentSuccess": {
      usePaymentSuccess: () => ({ celebrate: false, endCelebration() {} }),
    },
    "./app-delivery": { distanceOptionsSchema: z.any() },
    "@/components/ui/CompactTabs": { TabRail: "TabRail" },
    "./HqDeliveryPicker": { HqDeliveryPicker: "HqPicker" },
    "./PickupBranchPicker": { PickupBranchPicker: "PickupPicker" },
    "./DeliveryAddressLocation": { DeliveryAddressLocation: "AddressLocation" },
    "@/components/storefront/CheckoutProgress": {
      CheckoutProgress: "Progress",
    },
    "./OrderConfirmationCard": { OrderConfirmationCard: "Confirmation" },
    "./PaymentConfetti": { PaymentConfetti: "Confetti" },
    "./CheckoutCoupons": { CheckoutCoupons: "Coupons" },
    "@/components/ui/LoadingImage": { LoadingImage: "Image" },
    "./InAppPayment": { InAppPayment: "Payment" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
  };
  for (const [name, label] of Object.entries({
    Button: "Button",
    Input: "Input",
    Typography: "Text",
    Disclosure: "Disclosure",
    Commerce: "Notice",
  }))
    modules[`@/components/ui/${name}`] = { [label]: label };
  const ctx = {
    exports: {},
    setInterval: () => 1,
    clearInterval() {},
    require: (n) => {
      if (n in modules) return modules[n];
      throw Error(`Missing ${n}`);
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/PesapalCheckoutForm.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    ctx,
  );
  function render() {
    cursor = 0;
    const root = ctx.exports.PesapalCheckoutForm();
    tree = root.type(root.props);
    while (effects.length) effects.shift()();
  }
  function buttons(node = tree) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node))
      return node.flatMap((child) => (child ? buttons(child) : []));
    return [
      ...(node.type === "Button" ? [node] : []),
      ...(node.props?.children ? buttons(node.props.children) : []),
    ];
  }
  async function flush() {
    for (let i = 0; i < 4; i++) {
      render();
      await pause();
    }
  }
  function notices(node = tree) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node))
      return node.flatMap((child) => (child ? notices(child) : []));
    return [
      ...(node.type === "Notice" ? [node.props.message] : []),
      ...(node.props?.children ? notices(node.props.children) : []),
    ];
  }
  function findType(type, node = tree, match = () => true) {
    if (!node || typeof node !== "object") return null;
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = findType(type, child, match);
        if (found) return found;
      }
      return null;
    }
    if ((node.type === type || node.type?.name === type) && match(node.props))
      return node;
    return node.props?.children
      ? findType(type, node.props.children, match)
      : null;
  }
  async function choose(method, { schedule = true, address = true } = {}) {
    findType(
      "FulfilmentChoice",
      tree,
      (p) => p.title === method,
    ).props.onPress();
    await flush();
    if (schedule)
      findType("FulfilmentSlots").props.onRequest(
        new Date(Date.now() + 48 * 3600000).toISOString(),
      );
    if (method === "Delivery" && address) {
      for (const [label, text] of [
        ["Building", "Test street"],
        ["Area", "CBD"],
      ])
        findType("Input", tree, (p) =>
          p.label?.startsWith(label),
        )?.props.onChangeText(text);
    }
    await flush();
  }
  return {
    choose,
    calls,
    saved,
    flush,
    buttons,
    notices,
    findType,
    starts: () => starts,
  };
}
test("checkout keeps the review banner and shows size once, quantity, options and the line total", async () => {
  const c = checkout();
  await c.flush();
  const item = c.findType("CheckoutItem");
  assert.ok(item);
  const row = item.type({
    divider: true,
    line: {
      name: "Chocolate truffle",
      quantity: 3,
      price: 1200,
      selection: {
        size: "1 kg",
        variation_attributes: [
          { attribute: "Size", value: "1 kg" },
          { attribute: "Shape", value: "Square" },
        ],
      },
    },
  });
  const copy = JSON.stringify(row);
  assert.match(copy, /1 kg · Qty 3 · Shape: Square/);
  assert.equal(copy.match(/1 kg/g).length, 1);
  assert.match(copy, /KES 3600/);
  assert.match(JSON.stringify(c.findType("Gradient")), /Review your order/);
  assert.equal(c.starts(), 0);
});
test("unconfigured fulfilment explains the disabled checkout beside its total", async () => {
  const c = checkout({ pickup_enabled: false });
  await c.flush();
  assert.equal(
    c.buttons().find((b) => b.props.label === "Review confirmed total").props
      .disabled,
    true,
  );
  assert(
    c
      .notices()
      .some((message) =>
        /Ordering is waiting for pickup or delivery/.test(message),
      ),
  );
  assert.equal(c.calls.length, 0);
});

test("custom checkout waits for a full day and sends the selected instant", async () => {
  const c = checkout({
    custom_preparation: true,
    delivery_zones: [
      { id: "hosted-preview", name: "Test delivery", fee_minor: 0 },
    ],
  });
  const review = () =>
    c.buttons().find((b) => b.props.label === "Review confirmed total").props;
  await c.flush();
  assert.equal(review().disabled, true);
  await c.choose("Delivery", { schedule: false });
  const picker = () => c.findType("FulfilmentSlots").props;
  assert.equal(picker().custom, true);
  picker().onRequest(new Date(Date.now() + 23 * 3600000).toISOString());
  await c.flush();
  assert.equal(review().disabled, true);
  const valid = new Date(Date.now() + 25 * 3600000).toISOString();
  picker().onRequest(valid);
  await c.flush();
  assert.equal(review().disabled, false);
  review().onPress();
  await c.flush();
  assert.equal(
    c.calls.find((call) => call.path === "/v1/app-checkout/quote").body
      .requested_at,
    valid,
  );
});

test("a single delivery area is selected automatically for the quote", async () => {
  const c = checkout({
    delivery_zones: [{ id: "local-delivery", name: "Delivery", fee_minor: 0 }],
  });
  await c.flush();
  await c.choose("Delivery");
  const review = c
    .buttons()
    .find((b) => b.props.label === "Review confirmed total");
  assert.equal(review.props.disabled, false);
  review.props.onPress();
  await c.flush();
  const quote = c.calls.find((call) => call.path === "/v1/app-checkout/quote");
  assert.equal(quote.body.delivery_zone_id, "local-delivery");
  assert.equal(quote.body.fulfilment, "delivery");
});

test("hosted GPS pricing sends the pin quote instead of the free test zone", async () => {
  const c = checkout({
    test_checkout: true,
    delivery_zones: [
      { id: "hosted-preview", name: "Test delivery", fee_minor: 0 },
    ],
    distance_delivery: { enabled: false, preview: true, pickup_stores: [] },
  });
  await c.flush();
  await c.choose("Delivery");
  const review = () =>
    c.buttons().find((b) => b.props.label === "Review confirmed total");
  assert.equal(review().props.disabled, true);
  c.findType("HqPicker").props.onChange({
    id: "route-confirmed",
    fee_minor: 26500,
  });
  await c.flush();
  review().props.onPress();
  await c.flush();
  const { body } = c.calls.find(
    (call) => call.path === "/v1/app-checkout/quote",
  );
  assert.equal(body.delivery_quote_id, "route-confirmed");
  assert.equal(body.delivery_zone_id, null);
});

test("a missing distance quote explains how to unlock checkout", async () => {
  const c = checkout({ distance_delivery: { enabled: true } });
  await c.flush();
  await c.choose("Delivery");
  assert.equal(
    c.buttons().find((b) => b.props.label === "Review confirmed total").props
      .disabled,
    true,
  );
  assert(
    c
      .notices()
      .some((message) =>
        /Choose your delivery destination above/.test(message),
      ),
  );
});
test("lost app-order response locks new checkout and recovery reuses the original request without initiating payment", async () => {
  const c = checkout();
  await c.flush();
  await c.choose("Pickup");
  c.findType("PickupPicker").props.onSelect("branch");
  await c.flush();
  c.buttons()
    .find((b) => b.props.label === "Review confirmed total")
    .props.onPress();
  await c.flush();
  assert.equal(
    c.buttons().filter((b) => b.props.label === "Review confirmed total")
      .length,
    0,
  );
  assert.equal(
    c.buttons().filter((b) => b.props.label.startsWith("Pay KES")).length,
    1,
  );
  c.buttons()
    .find((b) => b.props.label.startsWith("Pay KES"))
    .props.onPress();
  await c.flush();
  assert(!c.buttons().some((b) => b.props.label === "Review confirmed total"));
  const recover = c
    .buttons()
    .find((b) => b.props.label === "Recover existing order request");
  assert(recover);
  recover.props.onPress();
  await c.flush();
  const creates = c.calls.filter((c) => c.path === "/v1/app-orders");
  assert.equal(creates.length, 2);
  assert.equal(
    creates[0].config.headers["Idempotency-Key"],
    creates[1].config.headers["Idempotency-Key"],
  );
  assert.equal(creates[0].body.quote_id, creates[1].body.quote_id);
  assert.equal(c.starts(), 0);
  assert.equal(
    c.calls.filter((c) => c.path === "/v1/app-checkout/quote").length,
    1,
  );
  assert.match(c.saved.get("cakecity.app-checkout.buyer"), /APP-RECOVERED/);
  assert.doesNotMatch(
    c.saved.get("cakecity.app-checkout.buyer"),
    /buyer@example|0712345678|billing|recipientPhone/,
  );
});

test("selecting and removing a checkout coupon refreshes the confirmed total without an Apply button or payment", async () => {
  const c = checkout({ pickup_enabled: true, delivery_zones: [] });
  await c.flush();
  await c.choose("Pickup");
  c.findType("PickupPicker").props.onSelect("branch");
  await c.flush();
  c.buttons()
    .find((b) => b.props.label === "Review confirmed total")
    .props.onPress();
  await c.flush();
  assert.equal(
    c.calls.filter((x) => x.path === "/v1/app-checkout/quote").length,
    1,
  );
  const coupons = c.findType("Coupons");
  assert.ok(coupons);
  coupons.props.onChange("welcome-buyer");
  await c.flush();
  let quotes = c.calls.filter((x) => x.path === "/v1/app-checkout/quote");
  assert.equal(quotes.length, 2);
  assert.equal(quotes[1].body.coupon_code, "welcome-buyer");
  assert.ok(c.buttons().some((b) => b.props.label === "Pay KES 2400"));
  c.findType("Coupons").props.onChange("");
  await c.flush();
  quotes = c.calls.filter((x) => x.path === "/v1/app-checkout/quote");
  assert.equal(quotes.length, 3);
  assert.equal(quotes[2].body.coupon_code, null);
  assert.ok(c.buttons().some((b) => b.props.label === "Pay KES 2500"));
  assert.equal(c.starts(), 0);
  assert.equal(c.calls.filter((x) => x.path === "/v1/app-orders").length, 0);
});

test("pickup stays visible and disabled while checkout settings load", async () => {
  const c = checkout({}, { data: undefined, isPending: true });
  await c.flush();
  const choice = c.findType("FulfilmentChoice");
  assert.ok(choice);
  assert.equal(choice.props.disabled, true);
  assert.equal(c.calls.length, 0);
});

test("failed checkout settings offer recovery without starting an order", async () => {
  const c = checkout({}, { data: undefined, isError: true });
  await c.flush();
  assert.ok(c.buttons().some((b) => /Retry/.test(b.props.label)));
  assert.equal(c.calls.length, 0);
});

test("pickup cannot request a price until a branch is selected", async () => {
  const c = checkout();
  await c.flush();
  assert.ok(c.notices().includes("Choose pickup or delivery."));
  await c.choose("Pickup", { schedule: false });
  assert.ok(
    c
      .notices()
      .some((message) => /Choose your pickup branch above/.test(message)),
  );
  assert.equal(
    c.buttons().find((b) => b.props.label === "Review confirmed total").props
      .disabled,
    true,
  );
  c.findType("PickupPicker").props.onSelect("branch");
  await c.flush();
  const blocked = c
    .buttons()
    .find((b) => b.props.label === "Review confirmed total").props;
  assert.equal(blocked.disabled, true);
  await blocked.onPress();
  await c.flush();
  assert.equal(
    c.calls.filter((call) => call.path === "/v1/app-checkout/quote").length,
    0,
  );
  c.findType("FulfilmentSlots").props.onRequest(
    new Date(Date.now() + 3600000).toISOString(),
  );
  await c.flush();
  assert.equal(
    c.buttons().find((b) => b.props.label === "Review confirmed total").props
      .disabled,
    false,
  );
});

test("a second bag can be quoted without reopening a previous paid, failed or cancelled checkout", async () => {
  for (const state of ["completed", "failed", "cancelled"]) {
    const c = checkout(
      {},
      {},
      {
        reference: "APP-FIRST",
        payment_state: state,
        paid_at: state === "completed" ? "2026-12-18" : null,
        total_minor: 250000,
      },
    );
    await c.flush();
    assert.ok(
      c.buttons().some((b) => b.props.label === "Review confirmed total"),
    );
    assert.equal(c.saved.has("cakecity.app-checkout.buyer"), false);
    assert.equal(c.starts(), 0);
  }
});
test("pending payment never opens or charges automatically when a new bag is checked out", async () => {
  const c = checkout(
    {},
    {},
    {
      reference: "APP-FIRST",
      payment_state: "pending",
      paid_at: null,
      total_minor: 250000,
    },
  );
  await c.flush();
  assert.ok(c.buttons().some((b) => b.props.label === "Check previous order"));
  c.buttons()
    .find((b) => b.props.label === "Continue with current bag")
    .props.onPress();
  await c.flush();
  assert.ok(
    c.buttons().some((b) => b.props.label === "Review confirmed total"),
  );
  assert.equal(c.starts(), 0);
  assert.ok(c.saved.has("cakecity.app-checkout.buyer"));
});
