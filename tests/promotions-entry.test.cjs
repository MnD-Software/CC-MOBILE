const { test } = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");

function entry(query, floating = true, selected, changes = [], motion = {}) {
  const routes = [],
    jsx = (type, props) => ({ type, props });
  const modules = {
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    react: {
      useEffect: () => {},
      useState: (initial) => [initial, () => {}],
      useRef: (current) => ({ current }),
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Pressable",
      Platform: { OS: motion.os ?? "ios" },
      useWindowDimensions: () => ({
        width: motion.width ?? 360,
        fontScale: motion.fontScale ?? 1,
      }),
    },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      Easing: { bezier: () => "curve" },
      useDerivedValue: (derive) => ({ value: derive() }),
      useAnimatedStyle: (style) => style(),
      withTiming: (value, config) => {
        motion.timing = config;
        return motion.at ?? value;
      },
    },
    "@/design/useReducedMotion": { useReducedMotion: () => !!motion.reduced },
    "@/components/ui/BottomSheet": { BottomSheet: "Wallet" },
    "@/components/ui/Button": { Button: "Button" },
    "expo-router": { router: { push: (path) => routes.push(path) } },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34 }),
    },
    "@tanstack/react-query": { useQuery: () => query },
    "@/theme/ThemeProvider": {
      useTheme: () => ({ colors: {}, isDark: motion.dark }),
    },
    "@/theme/tokens": { tokens: { shadow: { floating: {} } } },
    "@/auth/AuthProvider": {
      useAuth: () => ({ customer: motion.guest ? null : { id: "buyer" } }),
    },
    "@/design/useScreenActive": { useScreenActive: () => true },
    "@/components/ui/Commerce": { useToast: () => () => {} },
    "./PromotionPreview": { WalletCouponTicket: "WalletCouponTicket" },
    "@/components/ui/ClubArtwork": { ClubArtwork: "ClubArtwork" },
    "@/features/account/PinkSimba": { SimbaBadge: "SimbaBadge" },
    "@/components/ui/Typography": { Text: "Text" },
    "../account/GiftArrival": { GiftArrival: "GiftArrival" },
    "./coupon-wallet": {
      rememberOpenedGift: async (...args) => changes.push(args),
      clearGiftPreview: (scope) => changes.push(scope),
      setHiddenHomeRewards: async (...args) => changes.push(args),
      saveCouponCode: async (...args) => changes.push(args),
      selectCouponCode: async (...args) => changes.push(args),
      useCouponWallet: () => ({
        ready: !motion.loading,
        codes: motion.codes ?? [],
        hiddenOnHome: motion.hidden,
        openedGifts: motion.opened,
        preview: motion.preview,
        scope: "buyer",
        selected,
      }),
    },
    zod: require("zod"),
  };
  const context = { exports: {}, require: (name) => modules[name] ?? {} };
  const dismiss = { ...context, exports: {} };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/components/ui/DismissButton.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    dismiss,
  );
  modules["@/components/ui/DismissButton"] = dismiss.exports;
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
  const tree = context.exports.PromotionsShelf({
    floating,
    collapsed: { value: !!motion.collapsed },
  });
  function all(node) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap(all);
    if (typeof node.type === "function") return all(node.type(node.props));
    return [node, ...all(node.props?.children)];
  }
  return { tree, nodes: all(tree), routes };
}

test("the count stays centred, with a fixed height and no extra icon in its space", () => {
  for (const [count, width] of [
    [1, 16],
    [9, 16],
    [10, 21],
    [99, 21],
    [100, 27],
  ]) {
    const data = Array.from({ length: count }, (_, i) => ({
      code: "offer-" + i,
      personal: true,
    }));
    for (const selected of [undefined, "offer-0"]) {
      const { nodes } = entry({ data }, true, selected, [], {
        collapsed: true,
        dark: !!selected,
      });
      const frame = nodes.find((n) => n.type === "AnimatedView");
      assert.equal(frame.props.style[1].width, 43 + width);
      const badge = nodes.find((n) => n.props.testID === "home-reward-count");
      assert.equal(badge.props.style.width, width);
      assert.equal(badge.props.style.height, 16);
      const digits = badge.props.children.props;
      assert.equal(digits.children, count > 99 ? "99+" : count);
      assert.equal(digits.style.textAlign, "center");
      assert.equal(digits.style.color, selected ? "#005642" : "#94004A");
      assert.ok(nodes.some((n) => n.props.children === "Rewards"));
      assert.equal(
        nodes.find((n) => n.type === "Gradient").props.colors[0],
        "#D41076",
      );
      assert.equal(badge.props.style.right, 0);
      assert.ok(
        nodes.some((n) =>
          n.props.accessibilityLabel?.startsWith(
            "Your rewards, " + count + " available ",
          ),
        ),
      );
    }
  }
});

test("rewards contract continuously to a tappable Simba without dropping the label or count", () => {
  const widths = [];
  for (const at of [1, 0.7, 0.5, 0]) {
    const motion = { collapsed: true, at };
    const { nodes } = entry(
      { data: [{ code: "A", personal: true }] },
      true,
      undefined,
      [],
      motion,
    );
    const [frame, label] = nodes.filter((n) => n.type === "AnimatedView");
    widths.push(frame.props.style[1].width);
    assert.ok(nodes.some((n) => n.props.children === "Rewards"));
    assert.ok(nodes.some((n) => n.props.children === 1));
    assert.ok(nodes.some((n) => n.props.testID === "home-reward-count"));
    if (at <= 0.5) assert.equal(label.props.style[1].opacity, 0);
    assert.equal(motion.timing.duration, 210);
  }
  // The count stays inset in the bar, clear of the portrait.
  assert.equal(widths.at(-1), 59);
  assert.ok(widths.slice(1).every((w, i) => w < widths[i]));
  const reduced = { collapsed: true, reduced: true };
  const { nodes } = entry(
    { data: [{ code: "gift-a" }] },
    true,
    undefined,
    [],
    reduced,
  );
  assert.equal(reduced.timing, undefined);
  assert.equal(
    nodes.filter((n) => n.type === "AnimatedView")[0].props.style[1].width,
    widths.at(-1),
  );
});

test("wallet navigation waits for the exit animation and runs only once", () => {
  const { nodes, routes } = entry({ data: [{ code: "A", personal: true }] });
  const wallet = nodes.find((n) => n.type === "Wallet");
  nodes.find((n) => n.props.label === "View my Club card").props.onPress();
  assert.deepEqual(routes, []);
  wallet.props.onClosed();
  wallet.props.onClosed();
  assert.deepEqual(routes, ["/loyalty"]);
});

test("wallet tickets apply and remove the selected code from both Club and Home", () => {
  for (const floating of [false, true]) {
    const changes = [];
    const { nodes } = entry(
      {
        data: [
          { code: "FIRST", personal: true },
          { code: "SECOND", personal: true },
        ],
      },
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
  const { nodes } = entry({
    data: [
      { code: "A", personal: true },
      { code: "B", personal: true },
    ],
  });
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
test("Home needs a confirmed, unexpired reward, not a public promotion or stale selection", () => {
  for (const query of [
    { isPending: true },
    { isError: true, data: [{ code: "gift-old" }] },
    { data: [] },
    {
      data: [
        { code: "sale", personal: false },
        { code: "other-sale" },
        { code: "gift-public", personal: false },
      ],
    },
    { data: [{ code: "gift-old", expires_at: "2020-01-01" }] },
  ]) {
    assert.equal(entry(query, true, "gift-old").tree, null);
  }
  const reward = { data: [{ code: "gift-active" }] };
  for (const state of [{ guest: true }, { loading: true }])
    assert.equal(entry(reward, true, null, [], state).tree, null);
  assert.equal(entry({ data: [] }, false).tree, null);
});

test("Home counts personal and saved coupons, while Club still lists public offers", () => {
  const offers = {
    data: [
      { code: "public", personal: false },
      { code: "saved", personal: false },
      { code: "ccclub-a" },
      { code: "custom", personal: true },
    ],
  };
  const home = entry(offers, true, null, [], { codes: ["saved"] });
  assert.equal(
    home.nodes.filter((n) => n.type === "WalletCouponTicket").length,
    3,
  );
  assert.equal(
    entry(offers, false).nodes.filter((n) => n.type === "WalletCouponTicket")
      .length,
    4,
  );
});

test("dismissal survives scrolling and spending, and Club can restore it before a new reward arrives", () => {
  const changes = [];
  const offers = { data: [{ code: "gift-one" }, { code: "stamp-two" }] };
  const home = entry(offers, true, "gift-one", changes, { collapsed: true });
  home.nodes
    .find((n) => n.props.accessibilityLabel === "Hide rewards from Home")
    .props.onPress();
  const hidden = Array.from(changes[0][1]);
  assert.deepEqual(hidden, ["gift-one", "stamp-two"]);
  assert.equal(changes[0][0], "buyer");
  assert.equal(entry(offers, true, "gift-one", [], { hidden }).tree, null);
  assert.equal(
    entry({ data: offers.data.slice(1) }, true, null, [], { hidden }).tree,
    null,
  );
  const club = entry(offers, false, "gift-one", changes, { hidden });
  club.nodes
    .find((n) => n.props.label === "Show rewards on Home")
    .props.onPress();
  assert.equal(changes[1][1].length, 0);
  assert.ok(
    entry(
      { data: [...offers.data, { code: "birthdaycake-new" }] },
      true,
      null,
      [],
      { hidden },
    ).tree,
  );
});

test("Home shows a compact Simba rewards capsule independently of Club coupons", () => {
  const offers = { data: [{ code: "SAMPLE", personal: true }] };
  const home = entry(offers);
  const gradient = home.nodes.find((n) => n.type === "Gradient");
  assert.equal(gradient.props.pointerEvents, "none");
  assert.equal(gradient.props.style.height, 38);
  assert.equal(home.nodes.find((n) => n.type === "SimbaBadge").props.size, 28);
  assert.ok(!entry(offers, false).nodes.some((n) => n.type === "Gradient"));
});

test("Rewards and dismiss have separate full-size targets even when the pill is compact", () => {
  const data = Array.from({ length: 100 }, (_, i) => ({ code: "gift-" + i }));
  for (const [os, target] of [
    ["ios", 44],
    ["android", 48],
  ]) {
    for (const collapsed of [true, false]) {
      const { nodes } = entry({ data }, true, null, [], {
        os,
        collapsed,
        width: 320,
        fontScale: 1.6,
      });
      const frame = nodes.find((n) => n.type === "AnimatedView");
      const width = frame.props.style[1].width;
      const primary = nodes.find((n) =>
        n.props.accessibilityLabel?.startsWith("Your rewards"),
      );
      const close = nodes.find(
        (n) => n.props.accessibilityLabel === "Hide rewards from Home",
      );
      assert.equal(primary.props.style({ pressed: false }).height, target);
      assert.equal(close.props.style.width, target);
      assert.equal(close.props.style.height, target);
      assert.equal(
        close.props.children({ pressed: false }).props.style.width,
        26,
      );
      assert.ok(width >= target && width + target <= 240);
      const badge = nodes.find((n) => n.props.testID === "home-reward-count");
      assert.ok(width >= 43 + badge.props.style.width);
      assert.ok(badge.props.style.height < 38);
      assert.ok(nodes.some((n) => n.props.children === "99+"));
    }
  }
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

test("recent personal rewards survive a network hiccup, never auth failures or expiry", () => {
  const cached = {
    data: [{ code: "gift-active", personal: true }],
    isError: true,
    isRefetchError: true,
    dataUpdatedAt: Date.now(),
  };
  assert.ok(entry(cached).tree);
  assert.equal(entry({ ...cached, error: { status: 401 } }).tree, null);
  assert.equal(entry({ ...cached, error: { status: 403 } }).tree, null);
  assert.equal(
    entry({ ...cached, dataUpdatedAt: Date.now() - 301000 }).tree,
    null,
  );
  assert.equal(
    entry({ ...cached, data: [{ code: "gift-old", expires_at: "2020-01-01" }] })
      .tree,
    null,
  );
  assert.equal(
    entry(cached, true, null, [], { hidden: ["gift-active"] }).tree,
    null,
  );
});

test("Home reserves the gold reveal for unopened, unexpired personal gifts and queues the next", () => {
  const changes = [];
  const item = {
    code: "gift-paid-1",
    personal: true,
    amount_minor: 125000,
    gift_sender: "Anne",
    gift_message: "Well done!",
  };
  const data = [
    { ...item, code: "gift-public", personal: false },
    { ...item, expires_at: "2020-01-01" },
    item,
    { ...item, code: "gift-paid-2" },
  ];
  const get = (motion = {}) =>
    entry({ data }, true, null, changes, motion).nodes.find(
      (n) => n.type === "GiftArrival",
    )?.props;
  assert.equal(get().count, 2);
  assert.equal(get().gift.gift_message, "Well done!");
  get().onRead();
  assert.deepEqual(changes, [["buyer", "gift-paid-1"]]);
  assert.equal(get({ opened: [item.code] }).gift.code, "gift-paid-2");
  assert.equal(get({ opened: [item.code, "gift-paid-2"] }), undefined);
  assert.equal(get({ hidden: [item.code, "gift-paid-2"] }), undefined);
  assert.equal(get({ guest: true }), undefined);
  assert.equal(get({ loading: true }), undefined);
  assert.equal(
    entry({ isError: true, error: { status: 401 }, data }, true).tree,
    null,
  );
  assert.ok(
    !entry({ data }, false).nodes.some((n) => n.type === "GiftArrival"),
  );
});
test("a local preview can be opened and dismissed even when the rewards server is unavailable", () => {
  const changes = [];
  const preview = { amount_minor: 50000, gift_message: "Private" };
  const props = entry({ isError: true }, true, null, changes, {
    preview,
  }).nodes.find((n) => n.type === "GiftArrival").props;
  assert.equal(props.preview, true);
  assert.equal(props.gift, preview);
  props.onRead();
  assert.deepEqual(changes, ["buyer"]);
});
