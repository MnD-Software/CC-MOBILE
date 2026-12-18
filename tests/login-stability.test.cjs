require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const {
  validatedPreferences,
} = require("../src/features/commerce/preference-validation.ts");
const {
  publicEntryRoute,
  accountDestination,
} = require("../src/auth/route-access.ts");

test("broken saved preferences cannot crash account/profile/DIY after login", () => {
  const good = {
    id: "keep",
    name: "Caramel",
    version: "inventory-v1",
    selections: { colour: ["#FFF8EE"] },
    message: "Happy birthday",
    updated_at: "2026-11-14",
  };
  for (const bad of [
    null,
    [],
    "old state",
    { savedSlugsByOwner: null, designs: null, profileAvatars: null },
  ]) {
    const prefs = validatedPreferences(bad);
    assert.deepEqual(prefs.savedSlugsByOwner, {});
    assert.deepEqual(prefs.designs, {});
  }
  const prefs = validatedPreferences({
    designs: { alice: [null, { id: "broken" }, good], bob: "broken" },
    savedSlugsByOwner: { alice: ["cake"], bob: "broken" },
    profileAvatars: {
      alice: { kind: "photo", value: "file:///photo.jpg" },
      bob: null,
    },
  });
  assert.deepEqual(prefs.designs.alice, [good]);
  assert.deepEqual(prefs.designs.bob, []);
  assert.equal(prefs.profileAvatars.bob, undefined);
  assert.deepEqual(prefs.savedSlugsByOwner, { alice: ["cake"] });
});
test("sign up/reset/legal are public, shopping and departments require an account", () => {
  for (const route of [
    "/sign-in",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/legal",
    "/information/privacy-policy",
  ])
    assert.equal(publicEntryRoute(route), true);
  for (const route of [
    "/",
    "/home",
    "/custom",
    "/shop",
    "/checkout",
    "/workspace",
    "/order/one",
  ])
    assert.equal(publicEntryRoute(route), false);
  assert.equal(accountDestination("customer"), "/home");
  assert.equal(accountDestination("corporate_client"), "/corporate");
  assert.equal(accountDestination("dispatch"), "/workspace");
});
function extract(file, name) {
  const ast = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fn = ast.statements.find(
    (n) => ts.isFunctionDeclaration(n) && n.name?.text === name,
  );
  return ts.transpileModule(
    fn.getText(ast).replace(/^export /, "") + `\nexports.component=${name};`,
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
}
function hooks() {
  let index = 0;
  const slots = [],
    effects = [];
  let pending = [];
  return {
    begin() {
      index = 0;
      pending = [];
    },
    flush() {
      for (const e of pending) e();
    },
    useState(value) {
      const i = index++;
      if (!(i in slots))
        slots[i] = typeof value === "function" ? value() : value;
      return [
        slots[i],
        (v) => {
          slots[i] = typeof v === "function" ? v(slots[i]) : v;
        },
      ];
    },
    useRef(value) {
      const i = index++;
      return (slots[i] ??= { current: value });
    },
    useEffect(fn, deps) {
      const i = index++;
      if (!effects[i] || !deps || deps.some((v, j) => v !== effects[i].deps[j]))
        pending.push(() => {
          effects[i]?.cleanup?.();
          effects[i] = { deps, cleanup: fn() };
        });
    },
  };
}
const jsx = (type, props, key) => ({ type, props, key });
function find(tree, predicate) {
  if (!tree || typeof tree !== "object") return null;
  if (Array.isArray(tree)) {
    for (const x of tree) {
      const result = find(x, predicate);
      if (result) return result;
    }
    return null;
  }
  if (predicate(tree)) return tree;
  return find(tree.props?.children, predicate);
}
test("auth boundary waits for root navigation and does not compete with login role redirect", () => {
  const h = hooks();
  let customer = null,
    path = "/shop",
    ready = false;
  const routes = [];
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    ...h,
    useAuth: () => ({ customer, restoring: false }),
    useTheme: () => ({ colors: {} }),
    usePathname: () => path,
    useRootNavigationState: () => (ready ? { key: "root" } : undefined),
    publicEntryRoute,
    isStaffRole: (role) => !!role && role !== "customer",
    staffRouteAllowed: () => false,
    rememberCustomerRoute: () => {},
    router: { replace: (r) => routes.push(r) },
    View: "View",
    ActivityIndicator: "Spinner",
  };
  vm.runInNewContext(
    extract("src/auth/StaffRouteBoundary.tsx", "StaffRouteBoundary"),
    context,
  );
  const render = () => {
    h.begin();
    context.exports.component({ children: null });
    h.flush();
  };
  render();
  assert.deepEqual(routes, []);
  ready = true;
  render();
  assert.deepEqual(routes, ["/sign-in"]);
  path = "/sign-in";
  customer = { id: "dispatch", role: "dispatch" };
  render();
  assert.deepEqual(routes, ["/sign-in"]);
  path = "/shop";
  render();
  assert.deepEqual(routes, ["/sign-in", "/workspace"]);
});
/** Sandbox for InventoryEditor: hooks, inventory and the studio helpers. */
function studioContext(h, prefs, cakes, overrides = {}) {
  return {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    ...h,
    useSafeAreaInsets: () => ({ bottom: 0 }),
    useTheme: () => ({ colors: {} }),
    useAuth: () => ({ customer: { id: "alice" } }),
    useToast: () => () => {},
    useBag: (fn) => fn({ addBundle: () => true }),
    usePreferences: (fn) => fn(prefs),
    randomUUID: () => "draft",
    useCallback: (fn) => fn,
    useFocusEffect() {},
    SearchIcon: "SearchIcon",
    EMPTY_DESIGNS: [],
    tokens: require("../src/theme/tokens.ts").tokens,
    setTimeout: () => 1,
    clearTimeout() {},
    useQuery: (options) => ({
      data: options.queryKey[0] === "diy-inventory" ? cakes : [],
      isPending: false,
      isError: false,
    }),
    api: {},
    Screen: "Screen",
    View: "View",
    Pressable: "Pressable",
    LinearGradient: "Gradient",
    GlossSheen: "GlossSheen",
    Text: "Text",
    Button: "Button",
    Input: "Input",
    ScrollView: "ScrollView",
    TypingScrollView: "TypingScrollView",
    StudioSlider: "StudioSlider",
    LoadingBar: "LoadingBar",
    TextInput: "TextInput",
    Ionicons: "Icon",
    CakeCanvas: "Canvas",
    CakeStage: "CakeStage",
    useWindowDimensions: () => ({ height: 844, width: 390 }),
    useStudioKeyboard: () => ({
      editing: false,
      field: "",
      scrollRef: { current: null },
      onFocus() {},
      onBlur() {},
      reveal() {},
      dismiss() {},
    }),
    BrandLogo: "BrandLogo",
    IconButton: "IconButton",
    CustomerBagButton: "CustomerBagButton",
    NeonDiyShortcut: "NeonDiyShortcut",
    cakeWeightKg: require("../src/features/studio/cake-scene.ts").cakeWeightKg,
    ...require("../src/features/studio/real-cake.ts"),
    ...require("../src/features/studio/diy-spec.ts"),
    ...require("../src/features/studio/studio-choices.ts"),
    STEPS: ["Flavour", "Colours", "Build", "Extras", "Message"],
    LAST_STEP: 4,
    DEFAULT_TIERS: ["#FFF8EE", "#FFF8EE", "#FFF8EE"],
    ChoiceCard: "ChoiceCard",
    TierGlyph: "TierGlyph",
    IcingGlyph: "IcingGlyph",
    SectionTitle: "SectionTitle",
    SwatchGrid: "SwatchGrid",
    TierStackPreview: "TierStackPreview",
    CustomCakeBrief: "Inspo",
    SizeFinishPicker: "Sizes",
    Notice: "Notice",
    Feedback: "Feedback",
    Skeleton: "Skeleton",
    LoadingImage: "Image",
    Disclosure: "Disclosure",
    cash: String,
    appMedia: (x) => x,
    router: { push() {} },
    Date,
    Math,
    Set,
    Map,
    encodeURIComponent,
    ...overrides,
  };
}
test("new DIY sketches preserve prior saves even when the same cake and size are selected", () => {
  const h = hooks();
  let serial = 0;
  const designs = { alice: [] };
  const cake = {
    id: 12,
    name: "Caramel cake",
    price_minor: 100000,
    variants: [],
    canvas_colour: "#FFF8EE",
    image: "https://example.com/cake.jpg",
  };
  const prefs = {
    designs,
    saveDesign(owner, design) {
      designs[owner] = [
        design,
        ...designs[owner].filter((x) => x.id !== design.id),
      ];
    },
    deleteDesign() {},
  };
  const context = studioContext(h, prefs, [cake], {
    cakeWeightKg: () => null,
    randomUUID: () => "draft-" + ++serial,
  });
  vm.runInNewContext(
    extract("src/features/studio/InventoryStudio.tsx", "InventoryEditor"),
    context,
  );
  let tree;
  const render = () => {
    h.begin();
    tree = context.exports.component();
    h.flush();
  };
  const choose = () => {
    const radio = find(
      tree,
      (n) => n.props?.accessibilityRole === "radio" && n.key === 12,
    );
    assert.ok(radio);
    radio.props.onPress();
    render();
  };
  render();
  choose();
  assert.ok(tree.props.right);
  tree.props.right.props.onPress();
  render();
  assert.equal(designs.alice.length, 1);
  assert.equal(tree.props.right, undefined);
  choose();
  const actions = find(tree, (n) => n.props?.testID === "diy-fixed-actions");
  assert.ok(actions, "DIY keeps its actions outside the scrolling options");
  assert.ok(
    find(
      actions,
      (n) => n.type === "Button" && n.props.label === "Save sketch",
    ),
  );
  find(
    tree,
    (n) => n.type === "Button" && n.props.label === "Save sketch",
  ).props.onPress();
  render();
  assert.equal(designs.alice.length, 2);
  assert.notEqual(designs.alice[0].id, designs.alice[1].id);
  // The stage is 3D-only now: no photo placement editor, nothing to save.
  const stage = find(tree, (n) => n.type === "CakeStage");
  assert.equal(stage.props.onPlacementChange, undefined);
  assert.equal(designs.alice[0].placement, undefined);
  find(
    tree,
    (n) => n.props?.accessibilityRole === "tab" && n.key === "saved",
  ).props.onPress();
  render();
  assert.ok(find(tree, (n) => n.props?.label === "Continue creating"));
  assert.ok(!find(tree, (n) => n.type === "CakeStage"));
});

test("DIY offers colours, then shape, tiers and icing, and keeps every tier coloured", () => {
  const h = hooks();
  const designs = { alice: [] };
  const prefs = {
    designs,
    saveDesign(owner, design) {
      designs[owner] = [design, ...designs[owner]];
    },
    deleteDesign() {},
  };
  const variant = (id, size) => ({
    id,
    name: "Vanilla",
    price_minor: 500000,
    image: null,
    attributes: [{ name: "Cake Size", value: size }],
    variants: [],
  });
  const cake = {
    id: 21,
    name: "Vanilla",
    price_minor: 500000,
    image: "https://example.com/vanilla.jpg",
    attributes: [],
    variants: [variant(22, "3kg-serves-30"), variant(23, "4kg-serves-40")],
  };
  const context = studioContext(h, prefs, [cake]);
  vm.runInNewContext(
    extract("src/features/studio/InventoryStudio.tsx", "InventoryEditor"),
    context,
  );
  let tree;
  const render = () => {
    h.begin();
    tree = context.exports.component();
    h.flush();
  };
  const press = (predicate) => {
    const node = find(tree, predicate);
    assert.ok(node);
    node.props.onPress();
    render();
  };
  const stage = () => find(tree, (n) => n.type === "CakeStage").props;
  const steps = () =>
    find(tree, (n) => n.props?.testID === "diy-fixed-steps").props.children.map(
      (tab) => tab.props.accessibilityLabel,
    );
  render();
  press((n) => n.props?.accessibilityRole === "radio" && n.key === 21);
  // Colours come straight after the flavour; extras follow the build.
  assert.deepEqual(steps(), [
    "Step 1: Flavour",
    "Step 2: Colours",
    "Step 3: Build",
    "Step 4: Extras",
    "Step 5: Message",
  ]);
  press((n) => n.type === "Button" && n.props.label === "Next: Build");
  // A 3 kg cake allows two tiers but not three.
  const card = (title) =>
    find(tree, (n) => n.type === "ChoiceCard" && n.props.title === title);
  assert.equal(card("2 tiers").props.disabled, false);
  assert.equal(card("3 tiers").props.disabled, true);
  find(tree, (n) => n.type === "Sizes").props.onSelect(cake.variants[1]);
  render();
  press((n) => n.type === "ChoiceCard" && n.props.title === "3 tiers");
  press((n) => n.type === "ChoiceCard" && n.props.title === "Square");
  press((n) => n.type === "ChoiceCard" && n.props.title === "Hard icing");
  assert.equal(stage().sizeKg, 4);
  assert.equal(stage().design.shape, "square");
  assert.equal(stage().design.icing, "hard");
  // Fondant cannot keep piped rosettes; it moves to a fondant finish.
  assert.equal(stage().design.border, "pearls");
  assert.equal(stage().design.tierColours.length, 3);
  assert.match(
    stage().caption,
    /23 cm square base · 3 tiers · 4 kg · serves 40/,
  );
  press((n) => n.props?.accessibilityLabel === "Step 2: Colours");
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Use the Blush ombré colour scheme",
  ).props.onPress();
  render();
  assert.deepEqual(
    [...stage().design.tierColours],
    ["#C2185B", "#EC6FA9", "#F7B6D2"],
  );
  press((n) => n.type === "Button" && n.props.label === "Next: Build");
  press((n) => n.type === "Button" && n.props.label === "Next: Extras");
  press((n) => n.type === "Button" && n.props.label === "Next: Message");
  assert.ok(find(tree, (n) => n.props?.testID === "diy-summary"));
  // Shrinking the cake lowers the tiers it can carry.
  press((n) => n.props?.accessibilityLabel === "Step 3: Build");
  find(tree, (n) => n.type === "Sizes").props.onSelect(cake.variants[0]);
  render();
  assert.equal(stage().design.tierColours.length, 2);
  find(
    tree,
    (n) => n.type === "Button" && n.props.label === "Save sketch",
  ).props.onPress();
  render();
  const saved = designs.alice[0];
  assert.equal(saved.version, "inventory-v2");
  assert.deepEqual([...saved.selections.shape], ["square"]);
  assert.deepEqual([...saved.selections.tiers], ["2"]);
  assert.deepEqual([...saved.selections.icing], ["hard"]);
});

test("biometric preferences never carry an old account's state through a switch", async () => {
  const h = hooks();
  let owner = "alice";
  const reads = [];
  const listeners = new Set();
  const context = {
    exports: {},
    ...h,
    getStorageItem: () =>
      new Promise((resolve, reject) => reads.push({ resolve, reject })),
    key: (x) => x,
    listeners,
    unlockDevice: async () => {},
    setStorageItem: async () => {},
  };
  vm.runInNewContext(
    extract("src/auth/biometrics.ts", "useBiometricPreference"),
    context,
  );
  const render = () => {
    h.begin();
    const value = context.exports.component(owner);
    h.flush();
    return value;
  };
  render();
  reads[0].resolve("1");
  await Promise.resolve();
  assert.equal(render().enabled, true);
  owner = "bob";
  const switching = render();
  assert.equal(switching.ready, false);
  assert.equal(switching.enabled, false);
  reads[1].resolve("0");
  await Promise.resolve();
  assert.equal(render().ready, true);
  assert.equal(render().enabled, false);
  owner = "charlie";
  render();
  owner = "dana";
  render();
  reads[2].resolve("1");
  reads[3].resolve("0");
  await Promise.resolve();
  assert.equal(render().enabled, false);
});

test("a biometric prompt finishing late cannot unlock the next account", async () => {
  const h = hooks();
  let customer = { id: "alice" };
  let finish;
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    ...h,
    useAuth: () => ({ customer, logout: async () => {} }),
    useTheme: () => ({ colors: {} }),
    useBiometricPreference: () => ({ ready: true, enabled: true }),
    recentlyUnlocked: () => false,
    AppState: { addEventListener: () => ({ remove() {} }) },
    View: "View",
    Text: "Text",
    BrandLogo: "Logo",
    Button: "Button",
    unlockDevice: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
    disableBiometricUnlock: async () => {},
    Date,
  };
  vm.runInNewContext(
    extract("src/auth/BiometricGate.tsx", "BiometricGate"),
    context,
  );
  let tree;
  const render = () => {
    h.begin();
    tree = context.exports.component({ children: "private content" });
    h.flush();
  };
  render();
  render();
  find(
    tree,
    (n) => n.type === "Button" && n.props.label === "Use Face ID / fingerprint",
  ).props.onPress();
  customer = { id: "bob" };
  render();
  render();
  finish();
  await Promise.resolve();
  await Promise.resolve();
  render();
  assert.equal(tree.props.children[0].props.pointerEvents, "none");
  assert.ok(
    find(
      tree,
      (n) =>
        n.type === "Button" &&
        n.props.label === "Sign in with account password",
    ),
  );
});
