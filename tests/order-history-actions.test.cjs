require("./register.cjs");
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
const pause = () => new Promise((resolve) => setImmediate(resolve));
function history(status = "completed", order_number, overrides = {}) {
  let cursor = 0,
    tree,
    requests = 0,
    added = 0,
    resolveRequest;
  const states = [],
    refs = [],
    routes = [];
  const jsx = (type, props) => ({ type, props });
  const order = {
    reference: "APP-TEST",
    order_number,
    status,
    payment_state: "completed",
    created_at: "2026-11-27T10:00:00Z",
    total_minor: 300000,
    items: [],
    ...overrides,
  };
  const react = {
    useState: (initial) => {
      const i = cursor++;
      if (!(i in states)) states[i] = initial;
      return [
        states[i],
        (value) => {
          states[i] = typeof value === "function" ? value(states[i]) : value;
        },
      ];
    },
    useRef: (value) => {
      const i = cursor++;
      return refs[i] ?? (refs[i] = { current: value });
    },
    useEffect: () => {},
  };
  const modules = {
    "./customer-reference": require("../src/features/commerce/customer-reference.ts"),
    "./OrderHistoryTabs": {
      OrderHistoryTabs: "Tabs",
      OrderHistorySwipe: "Swipe",
    },
    "@/components/ui/BakeryArt": { BakeryArt: "BakeryArt" },
    "@/components/ui/Delight": { Reveal: "Reveal" },
    "@/components/storefront/GlassSurface": { GlassSurface: "GlassSurface" },
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Pressable",
      useWindowDimensions: () => ({ width: 320, fontScale: 1 }),
    },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Icon" },
    "@tanstack/react-query": {
      useInfiniteQuery: () => ({ data: { pages: [{ data: [order] }] } }),
    },
    "expo-router": {
      router: { push: (path) => routes.push(path), setParams() {} },
      useLocalSearchParams: () => ({ awaiting_receipt: "1" }),
    },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: { id: "buyer" } }) },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/design/useScreenActive": { useScreenActive: () => true },
    "@/components/ui/Commerce": {
      Screen: "Screen",
      useToast: () => (message) => routes.push(message),
      Feedback: "Feedback",
      Notice: "Notice",
      IconButton: "IconButton",
    },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/Input": { Input: "Input" },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/BottomSheet": { BottomSheet: "BottomSheet" },
    "@/components/ui/LoadingImage": { LoadingImage: "Image" },
    "@/components/ui/Skeleton": {
      Skeleton: "Skeleton",
      SkeletonHandoff: "Handoff",
    },
    "./app-media": { appMedia: (x) => x },
    "./app-orders": {
      appOrders: {
        receipt: async (ref) => {
          assert.equal(ref, order.reference);
          return order;
        },
      },
    },
    "./DeliveryComplete": { DeliveryComplete: "Review" },
    "./receipt-export": {
      receiptWindow: () => null,
      downloadReceipt: async (receipt) => {
        assert.equal(receipt, order);
        return "Saved";
      },
    },
    "./ActiveOrderCard": { orderStageLabel: (x) => x },
    "./order-history": { orderHistoryAction: () => "View order" },
    "./OrderDateField": { OrderDateField: "Date" },
    "./contracts": { money: String },
    "./useHomeOrders": {
      useHomeOrders: () => ({}),
      useAcknowledgeOrder: () => ({}),
    },
    "@/native/haptics": { selectionFeedback() {} },
    "./TrackOrderAction": { TrackOrderAction: "Track" },
    "./store": {
      useBag: {
        getState: () => ({
          addBundle: () => {
            added++;
            return true;
          },
        }),
      },
    },
    "@/features/experience/ExperienceScreen": {
      repeatOrder: () => {
        requests++;
        return new Promise((resolve) => (resolveRequest = resolve));
      },
    },
  };
  const context = {
    exports: {},
    require: (name) => {
      assert.ok(name in modules, name);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/OrdersHistoryScreen.tsx", "utf8"),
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
  function render() {
    cursor = 0;
    tree = context.exports.OrdersHistoryScreen();
    return tree;
  }
  function all(node = tree) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap((n) => (n ? all(n) : []));
    return [
      node,
      ...(node.props?.fixedContent ? all(node.props.fixedContent) : []),
      ...(node.props?.children ? all(node.props.children) : []),
    ];
  }
  render();
  return {
    render,
    all,
    buttons: () => all().filter((n) => n.type === "Button"),
    resolve: (lines = [{ product_id: 12, quantity: 1 }]) =>
      resolveRequest(lines),
    stats: () => ({ requests, added, routes }),
  };
}
test("completed history offers green View order and Reorder, with one in-flight reorder", async () => {
  const h = history();
  const view = h.buttons().find((b) => b.props.label === "View order"),
    repeat = h.buttons().find((b) => b.props.label === "Reorder");
  assert.equal(view.props.variant, "success");
  assert.ok(repeat);
  repeat.props.onPress();
  repeat.props.onPress();
  assert.equal(h.stats().requests, 1);
  h.render();
  assert.equal(
    h.buttons().find((b) => b.props.label === "Reorder").props.loading,
    true,
  );
  h.resolve();
  await pause();
  assert.equal(h.stats().added, 1);
  assert.deepEqual(h.stats().routes, ["/cart"]);
});
test("one-page history hides pagination and keeps filter and tracking controls reachable", () => {
  const h = history();
  assert.ok(
    !h.buttons().some((b) => ["Previous", "Next"].includes(b.props.label)),
  );
  const find = (type) => h.all().find((n) => n.type === type);
  find("Tabs").props.onChange("active");
  h.render();
  assert.equal(find("Tabs").props.tab, "active");
  h.all()
    .find((n) => n.props?.accessibilityLabel === "Filter by date or cake")
    .props.onPress();
  h.render();
  assert.equal(find("BottomSheet").props.visible, true);
  find("Input").props.onChangeText("Lotus");
  h.render();
  h.buttons()
    .find((b) => b.props.label === "Apply filters")
    .props.onPress();
  h.render();
  assert.equal(find("BottomSheet").props.visible, false);
  assert.ok(h.all().some((n) => n.props?.children === "Lotus"));
  find("Track").props.onPress();
  assert.equal(h.stats().routes[0].params.reference, "APP-TEST");
});
test("tabs stay outside the order scroll area and rows carry time and a short route", () => {
  const h = history("completed", "CC000032");
  const screen = h.all().find((n) => n.type === "Screen");
  assert.equal(screen.props.fixedContent.props.testID, "orders-fixed-controls");
  assert.ok(h.all(screen.props.fixedContent).find((n) => n.type === "Tabs"));
  assert.ok(
    h
      .all()
      .some((n) =>
        /27 Nov 2026.*1:00/i.test(n.props?.accessibilityLabel ?? ""),
      ),
  );
  h.buttons()
    .find((b) => b.props.label === "View order")
    .props.onPress();
  assert.equal(h.stats().routes[0].params.reference, "CC000032");
});
test("cancelled orders are not styled as completed and have no Reorder action", () => {
  const h = history("cancelled");
  assert.equal(
    h.buttons().find((b) => b.props.label === "View order").props.variant,
    "outline",
  );
  assert.ok(!h.buttons().some((b) => b.props.label === "Reorder"));
});

test("swiping back to active orders shows only known fulfilment progress", () => {
  for (const status of ["preparing", "awaiting_payment", "unknown"]) {
    const h = history(status);
    const swipe = h.all().find((n) => n.type === "Swipe");
    assert.equal(swipe.props.tab, "past");
    swipe.props.onChange("active");
    h.render();
    const bar = h.all().find((n) => n.props?.testID === "order-progress");
    assert.equal(!!bar, status === "preparing");
    assert.equal(h.all().find((n) => n.type === "Tabs").props.tab, "active");
    assert.equal(h.stats().requests, 0);
  }
});

test("history tiles show Nairobi dates and only offer rating after receipt confirmation", async () => {
  const paid = {
    paid_at: "2026-11-27T22:31:00Z",
    created_at: "2026-11-27T22:30:00Z",
    fulfilment: "pickup",
    items: [{ name: "Milky Caramel", image: "cake.jpg", quantity: 1 }],
  };
  const h = history("completed", "CC000023", paid);
  const texts = h
    .all()
    .filter((n) => n.type === "Text")
    .map((n) => n.props.children);
  assert.ok(texts.includes("28") && texts.includes("Nov"));
  assert.ok(texts.some((t) => /Pickup.*1:30/i.test(t)));
  assert.equal(
    h.all().find((n) => n.type === "Image").props.source.uri,
    "cake.jpg",
  );
  assert.ok(!h.buttons().some((b) => b.props.label === "Rate"));
  h.buttons()
    .find((b) => b.props.label === "Receipt")
    .props.onPress();
  await pause();
  assert.deepEqual(h.stats().routes, ["Saved"]);
  const canRate = history("completed", "CC000023", {
    ...paid,
    received_at: paid.paid_at,
    can_rate: true,
  });
  canRate
    .buttons()
    .find((b) => b.props.label === "Rate")
    .props.onPress();
  canRate.render();
  const review = canRate.all().find((n) => n.type === "Review");
  assert.equal(review.props.order.reference, "APP-TEST");
  assert.equal(review.props.reviewOnly, true);
});

test("cancelling the reorder review leaves the bag and route unchanged", async () => {
  const h = history();
  h.buttons()
    .find((b) => b.props.label === "Reorder")
    .props.onPress();
  h.resolve([]);
  await pause();
  assert.equal(h.stats().added, 0);
  assert.deepEqual(h.stats().routes, []);
});
