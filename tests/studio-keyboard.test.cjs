require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function hooks() {
  const slots = [];
  const cleanups = [];
  let index = 0;
  return {
    reset() {
      index = 0;
    },
    useState(initial) {
      const i = index++;
      if (!(i in slots))
        slots[i] = typeof initial === "function" ? initial() : initial;
      return [
        slots[i],
        (v) => {
          slots[i] = typeof v === "function" ? v(slots[i]) : v;
        },
      ];
    },
    useRef(initial) {
      const i = index++;
      return (slots[i] ??= { current: initial });
    },
    useCallback(fn) {
      return fn;
    },
    useEffect(effect) {
      const i = index++;
      if (!(i in slots)) {
        slots[i] = true;
        cleanups.push(effect());
      }
    },
    cleanup() {
      cleanups.forEach((fn) => fn?.());
    },
  };
}

function keyboard(os) {
  const react = hooks(),
    listeners = new Map(),
    frames = new Map(),
    scrolled = [];
  let frameId = 0,
    dismissed = 0;
  const context = {
    exports: {},
    require(name) {
      if (name === "react") return react;
      if (name === "react-native")
        return {
          Platform: { OS: os },
          Keyboard: {
            dismiss() {
              dismissed++;
            },
            addListener(name, listener) {
              listeners.set(name, listener);
              return {
                remove() {
                  listeners.delete(name);
                },
              };
            },
          },
        };
      throw Error(name);
    },
    requestAnimationFrame(fn) {
      frames.set(++frameId, fn);
      return frameId;
    },
    cancelAnimationFrame(id) {
      frames.delete(id);
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/studio/useStudioKeyboard.ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  const render = () => {
    react.reset();
    return context.exports.useStudioKeyboard();
  };
  const api = render();
  api.scrollRef.current = {
    scrollResponderScrollNativeHandleToKeyboard(...args) {
      scrolled.push(args);
    },
  };
  return {
    render,
    scrolled,
    listeners,
    frames,
    dismissed: () => dismissed,
    emit(name) {
      listeners.get(name)?.();
    },
    flush() {
      while (frames.size) {
        const batch = [...frames.values()];
        frames.clear();
        batch.forEach((fn) => fn());
      }
    },
    cleanup: react.cleanup,
  };
}

for (const os of ["ios", "android"]) {
  test(`${os}: typing folds the studio immediately and scrolls the input clear of Done`, () => {
    const k = keyboard(os),
      input = {};
    k.render().onFocus({ target: input }, "Your cake message");
    assert.equal(k.render().editing, true);
    assert.equal(k.render().field, "Your cake message");
    k.flush();
    assert.deepEqual(k.scrolled, [[input, 72, true]]);
    k.emit("keyboardDidShow");
    k.flush();
    assert.equal(k.scrolled.length, 2);
    k.render().dismiss();
    assert.equal(k.render().editing, false);
    assert.equal(k.dismissed(), 1);
    k.emit("keyboardDidShow");
    k.flush();
    assert.equal(
      k.render().editing,
      false,
      "late keyboard events cannot reopen editing after Done",
    );
    k.cleanup();
  });

  test(`${os}: native keyboard dismissal restores the studio and pending work is cancelled on unmount`, () => {
    const k = keyboard(os);
    k.render().onFocus({ target: {} }, "Your budget");
    k.emit(os === "ios" ? "keyboardWillHide" : "keyboardDidHide");
    assert.equal(k.render().editing, false);
    k.cleanup();
    assert.equal(k.listeners.size, 0);
    assert.equal(k.frames.size, 0);
  });
}

test("the fixed flavour search never attempts to measure an input outside the scroll view", () => {
  const k = keyboard("android");
  k.render().onFocus({ target: {} }, "Find your flavour", false);
  k.emit("keyboardDidShow");
  k.flush();
  assert.equal(k.render().editing, true);
  assert.equal(k.scrolled.length, 0);
  k.cleanup();
});

test("switching fields keeps native typing mode open and only scrolls the new field", () => {
  const k = keyboard("ios"),
    first = {},
    second = {};
  k.render().onFocus({ target: first }, "Your occasion");
  k.render().onBlur({ target: first });
  k.render().onFocus({ target: second }, "Your design notes");
  k.flush();
  assert.equal(k.render().editing, true);
  assert.deepEqual(k.scrolled, [[second, 72, true]]);
  k.cleanup();
});

test("web: the active field scrolls into view and Done releases keyboard focus", () => {
  const k = keyboard("web");
  let revealed = 0,
    blurred = 0;
  const input = {
    scrollIntoView() {
      revealed++;
    },
    blur() {
      blurred++;
    },
  };
  k.render().onFocus({ target: input }, "Your design notes");
  k.flush();
  assert.equal(revealed, 1);
  k.render().dismiss();
  assert.equal(blurred, 1);
  assert.equal(k.render().editing, false);
  k.cleanup();
});

test("web: input blur must not remove Done before its click can finish", () => {
  const k = keyboard("web"),
    input = {};
  k.render().onFocus({ target: input }, "Your cake message");
  k.render().onBlur({ target: input });
  assert.equal(k.render().editing, true);
  k.render().dismiss();
  assert.equal(k.render().editing, false);
  k.cleanup();
});

const jsx = (type, props) => ({ type, props });
function find(node, predicate) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap((n) => find(n, predicate));
  return [
    ...(predicate(node) ? [node] : []),
    ...find(node.props?.children, predicate),
    ...find(node.props?.header, predicate),
  ];
}
function editor(width, height, extras = []) {
  const react = hooks();
  const cake = {
    id: 1,
    name: "Vanilla Cake",
    price_minor: 300000,
    variants: [],
    attributes: [{ name: "Size", value: "3kg" }],
  };
  const keyboardState = {
    editing: false,
    field: "",
    scrollRef: { current: null },
    reveal() {},
  };
  keyboardState.onFocus = (_, label) => {
    keyboardState.editing = true;
    keyboardState.field = label;
  };
  keyboardState.onBlur = () => {};
  keyboardState.dismiss = () => {
    keyboardState.editing = false;
  };
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    ...react,
    useEffect() {},
    useFocusEffect() {},
    useCallback: (fn) => fn,
    useWindowDimensions: () => ({ width, height }),
    useStudioKeyboard: () => keyboardState,
    useSafeAreaInsets: () => ({ top: 24, bottom: 20 }),
    useTheme: () => ({ colors: new Proxy({}, { get: () => "#FFFFFF" }) }),
    useAuth: () => ({ customer: { id: "buyer", first_name: "Amani" } }),
    useToast: () => () => {},
    useBag: (fn) => fn({ addBundle() {} }),
    usePreferences: (fn) =>
      fn({ designs: {}, saveDesign() {}, deleteDesign() {} }),
    useQuery: ({ queryKey }) => ({
      data:
        queryKey[0] === "diy-inventory"
          ? [cake]
          : [
              ...extras,
              {
                id: 34710,
                name: "Number Candles",
                image: "https://example.test/2.jpg",
                price_minor: 10000,
                variants: [],
                attributes: [],
                slug: "number-candles",
              },
            ],
      isPending: false,
      isError: false,
    }),
    randomUUID: () => "draft",
    SearchIcon: "SearchIcon",
    searchHeight: 48,
    searchStyles: { frame: {}, field: { minHeight: 48 } },
    SavedCakePreview: "SavedCakePreview",
    SavedDesignCard: "SavedDesignCard",
    warmPreviews: () => ({}),
    readPreviews: async () => ({}),
    savePreviews: () => {},
    SimbaBadge: "SimbaBadge",
    CompactTabs: "CompactTabs",
    EMPTY_DESIGNS: [],
    DEFAULT_TIERS: ["#FFF8EE", "#FFF8EE", "#FFF8EE"],
    STEPS: ["Flavour", "Colours", "Build", "Extras", "Message"],
    MESSAGE_STEP: 4,
    REVIEW_STEP: 5,
    cash: (n) => String(n / 100),
    tokens: require("../src/theme/tokens.ts").tokens,
    ...require("../src/features/studio/diy-spec.ts"),
    ...require("../src/features/studio/studio-choices.ts"),
    cakeWeightKg: require("../src/features/studio/cake-scene.ts").cakeWeightKg,
    appMedia: (v) => v,
    Platform: { OS: "android" },
    router: { canGoBack: () => true },
  };
  for (const name of [
    "View",
    "Text",
    "Pressable",
    "Screen",
    "BrandLogo",
    "NeonDiyShortcut",
    "CustomerBagButton",
    "Button",
    "IconButton",
    "LinearGradient",
    "GlossSheen",
    "Ionicons",
    "TextInput",
    "CakeStage",
    "DesignActions",
    "ScrollView",
    "TypingScrollView",
    "TabRail",
    "TabSwipeArea",
    "SuccessBurst",
    "LoadingBar",
    "CustomCakeBrief",
    "Input",
    "Disclosure",
    "LoadingImage",
    "Skeleton",
    "Notice",
    "Feedback",
    "SizeFinishPicker",
    "SectionTitle",
    "ChoiceCard",
    "TierGlyph",
    "IcingGlyph",
    "SwatchGrid",
    "TierStackPreview",
  ])
    context[name] = name;
  context.useDesignHistory = require("./helpers/studio-history.cjs")(context);
  const file = "src/features/studio/InventoryStudio.tsx";
  const ast = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const code = ast.statements
    .find(
      (n) => ts.isFunctionDeclaration(n) && n.name?.text === "InventoryEditor",
    )
    .getText(ast);
  vm.runInNewContext(
    ts.transpileModule(code, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    context,
  );
  return {
    keyboardState,
    render() {
      react.reset();
      return context.exports.InventoryEditor();
    },
    find,
  };
}

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [375, 812],
  [390, 844],
  [412, 915],
  [430, 932],
]) {
  test(`Android ${width}x${height}: the live cake stays above scrolling options`, () => {
    const s = editor(width, height);
    const first = s.render();
    find(
      first,
      (n) => n.props?.accessibilityRole === "radio",
    )[0].props.onPress();
    for (const step of ["2: Colours", "3: Build", "4: Extras", "1: Flavour"]) {
      find(
        s.render(),
        (n) => n.props?.accessibilityLabel === "Step " + step,
      )[0].props.onPress();
      const tree = s.render();
      const fixed = find(tree, (n) => n.props?.testID === "diy-fixed-tabs")[0];
      const options = find(tree, (n) => n.type === "TypingScrollView")[0];
      const cake = find(fixed, (n) => n.type === "CakeStage");
      assert.equal(cake.length, 1);
      assert.equal(find(options, (n) => n.type === "CakeStage").length, 0);
      assert.equal(cake[0].props.paused, false);
      assert.equal(cake[0].props.name, "Vanilla Cake");
      if (height <= 640)
        assert.ok(
          cake[0].props.previewLimit >= 88 && cake[0].props.previewLimit <= 128,
        );
      assert.equal(options.props.scrollEnabled, true);
    }
  });
  test(`${width}x${height}: typing keeps the live cake visible, preserves the message and restores Save/Next`, () => {
    const s = editor(width, height);
    let tree = s.render();
    find(
      tree,
      (n) => n.type === "Pressable" && n.props.accessibilityRole === "radio",
    )[0].props.onPress();
    tree = s.render();
    find(
      tree,
      (n) => n.props?.accessibilityLabel === "Step 5: Message",
    )[0].props.onPress();
    tree = s.render();
    const editorView = find(
      tree,
      (n) => n.props?.testID === "diy-message-editor",
    )[0];
    assert.equal(find(editorView, (n) => n.type === "CakeStage").length, 1);
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-summary").length,
      0,
    );
    assert.equal(find(tree, (n) => n.type === "TypingScrollView").length, 0);
    let message = find(tree, (n) => n.type === "CakeStage")[0].props
      .messageEditor;
    message.onChangeText("Happy birthday Amani");
    message.onFocus({ target: {} });
    tree = s.render();
    const writing = find(
      tree,
      (n) => n.props?.testID === "diy-message-editor",
    )[0];
    assert.equal(writing.props.style.flex, 1);
    assert.equal(find(tree, (n) => n.type === "TypingScrollView").length, 0);
    assert.equal(find(writing, (n) => n.type === "CakeStage").length, 1);
    assert.equal(
      find(writing, (n) => n.props?.testID === "diy-summary").length,
      0,
    );
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-preview-space")[0].props.style
        .flex,
      1,
    );
    assert.equal(
      find(tree, (n) => n.type === "CakeStage").length,
      1,
      "the cake is retained, not unmounted",
    );
    assert.equal(
      find(tree, (n) => n.type === "CakeStage")[0].props.paused,
      false,
    );
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-fixed-steps")[0].props.style
        .display,
      "none",
    );
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-typing-actions").length,
      1,
    );
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-fixed-actions").length,
      0,
    );
    find(tree, (n) => n.props?.label === "Done")[0].props.onPress();
    tree = s.render();
    assert.equal(
      find(tree, (n) => n.type === "CakeStage")[0].props.messageEditor.value,
      "Happy birthday Amani",
    );
    assert.equal(
      find(tree, (n) => n.type === "CakeStage")[0].props.paused,
      false,
    );
    assert.equal(
      find(tree, (n) => n.props?.testID === "diy-fixed-actions").length,
      1,
    );
    assert.equal(find(tree, (n) => n.props?.label === "Save sketch").length, 1);
    assert.equal(
      find(tree, (n) => n.props?.accessibilityLabel === "Step 5: Message")[0]
        .props.accessibilityState.selected,
      true,
    );
    find(tree, (n) => n.props?.label === "Review design")[0].props.onPress();
    tree = s.render();
    const sheets = find(tree, (n) => n.props?.testID === "diy-summary");
    assert.equal(sheets.length, 1);
    const previews = find(tree, (n) => n.type === "CakeStage");
    assert.equal(previews.length, 1);
    assert.equal(
      find(sheets[0], (n) => n.type === "CakeStage")[0],
      previews[0],
    );
    assert.equal(
      previews[0].props.reviewHeight,
      height <= 640 ? 112 : width < 390 ? 124 : 144,
    );
    assert.equal(previews[0].props.messageEditor, undefined);
    assert.equal(
      find(tree, (n) => n.props?.label === "Get quote now").length,
      1,
    );
    assert.equal(
      find(
        tree,
        (n) => n.props?.testID === "diy-review-message",
      )[0].props.children.join(""),
      "“Happy birthday Amani”",
    );
    find(
      tree,
      (n) => n.props?.label === "Previous design step",
    )[0].props.onPress();
    tree = s.render();
    assert.equal(
      find(tree, (n) => n.type === "CakeStage")[0].props.messageEditor.value,
      "Happy birthday Amani",
    );
  });
}

test("sliding the Studio tabs and step rail preserves the current cake", () => {
  const s = editor(390, 844);
  const get = (label) =>
    find(s.render(), (n) => n.props?.accessibilityLabel === label)[0];
  find(
    s.render(),
    (n) => n.props?.accessibilityRole === "radio",
  )[0].props.onPress();
  get("Cake design steps").props.onSlide(4);
  const stage = () => find(s.render(), (n) => n.type === "CakeStage")[0].props;
  stage().messageEditor.onChangeText("Happy birthday");
  get("Cake studio").props.onSlide(1);
  assert.equal(find(s.render(), (n) => n.type === "CustomCakeBrief").length, 1);
  get("Cake studio").props.onSlide(0);
  assert.equal(stage().messageEditor.value, "Happy birthday");
  assert.equal(get("Cake design steps").props.index, 4);
});

test("Inspiration fields share typing mode and offer Done without showing DIY purchase actions", () => {
  const s = editor(320, 568);
  let tree = s.render();
  find(
    tree,
    (n) => n.type === "Pressable" && n.props.accessibilityRole === "tab",
  )[1].props.onPress();
  tree = s.render();
  find(tree, (n) => n.type === "CustomCakeBrief")[0].props.onFieldFocus(
    { target: {} },
    "Your design notes",
  );
  tree = s.render();
  assert.equal(find(tree, (n) => n.props?.label === "Done").length, 1);
  assert.equal(
    find(tree, (n) => n.props?.testID === "diy-fixed-actions").length,
    0,
  );
});

test("DIY flavours omit Mud Cake by name or slug and price the lowest iced option", () => {
  const {
    diyFlavours,
    flavourPrice,
  } = require("../src/features/studio/studio-choices.ts");
  const base = {
    name: "Vanilla Cake",
    slug: "vanilla",
    price_minor: 420000,
    variants: [],
  };
  const iced = {
    ...base,
    variants: [
      { ...base, price_minor: 450000 },
      {
        ...base,
        price_minor: 180000,
        attributes: [{ name: "Icing", value: "Uniced" }],
      },
      { ...base, price_minor: 300000 },
    ],
  };
  const inventory = [
    { ...base, name: "Choc Mud Cake" },
    { ...base, slug: "chocolate-mud-cake-1" },
    { ...base, name: "Chocolate MudCake", slug: "chocolate-mudcake" },
    iced,
  ];
  const results = diyFlavours(inventory);
  assert.equal(results.length, 1);
  assert.equal(results[0].name, "Vanilla Cake");
  assert.equal(flavourPrice(results[0]), 300000);
  assert.equal(flavourPrice(base), 420000);
  assert.equal(inventory.length, 4);
  assert.equal(iced.variants.length, 3);
});

test("flavour search shows compact results above the keyboard and a cake selection starts with Colours", () => {
  const s = editor(320, 568);
  let tree = s.render();
  assert.equal(
    find(tree, (n) => n.props?.testID === "diy-fixed-search").length,
    0,
  );
  find(tree, (n) => n.type === "CakeStage")[0].props.onSearch();
  tree = s.render();
  const search = find(tree, (n) => n.type === "TextInput")[0];
  assert.equal(search.props.autoFocus, true);
  search.props.onChangeText("Vanilla");
  search.props.onFocus({ target: {} });
  tree = s.render();
  const cake = find(
    tree,
    (n) => n.type === "Pressable" && n.props.accessibilityRole === "radio",
  )[0];
  assert.equal(cake.props.style({ pressed: false }).width, "100%");
  assert.equal(cake.props.style({ pressed: true }).width, "100%");
  assert.equal(
    find(cake, (n) => n.type === "LoadingImage")[0].props.style.height,
    48,
  );
  assert.equal(
    find(tree, (n) => n.props?.label === "See matching cakes").length,
    1,
  );
  cake.props.onPress();
  tree = s.render();
  assert.equal(s.keyboardState.editing, false);
  assert.equal(
    find(tree, (n) => n.props?.accessibilityLabel === "Step 2: Colours")[0]
      .props.accessibilityState.selected,
    true,
  );
  assert.equal(
    find(tree, (n) => n.type === "CakeStage")[0].props.name,
    "Vanilla Cake",
  );
});

test("DIY photos cover their frames and every accessory remains selectable past ten", () => {
  const extras = Array.from({ length: 35 }, (_, id) => ({
    id: 100 + id,
    name: "Party hat " + id,
    image: "https://example.test/hat.jpg",
    price_minor: 10000,
    variants: [],
    attributes: [],
    slug: "hat-" + id,
  }));
  const s = editor(430, 932, extras);
  const start = s.render();
  const cake = find(start, (n) => n.props?.accessibilityRole === "radio")[0];
  assert.equal(
    find(cake, (n) => n.type === "LoadingImage")[0].props.contentFit,
    "cover",
  );
  cake.props.onPress();
  find(
    s.render(),
    (n) => n.props?.accessibilityLabel === "Step 4: Extras",
  )[0].props.onPress();
  const choices = () =>
    find(
      s.render(),
      (n) =>
        n.props?.accessibilityRole === "checkbox" &&
        n.props.accessibilityLabel !== "Add number candles (optional)",
    );
  const rows = choices();
  assert.equal(rows.length, 35);
  for (const row of rows) {
    assert.equal(
      find(row, (n) => n.type === "LoadingImage")[0].props.contentFit,
      "cover",
    );
    row.props.onPress();
  }
  assert.ok(choices().every((row) => row.props.accessibilityState.checked));
  assert.equal(
    find(s.render(), (n) => n.type === "CakeStage")[0].props.price,
    "6500",
  );
  choices()[34].props.onPress();
  assert.equal(
    choices().filter((row) => row.props.accessibilityState.checked).length,
    34,
  );
});

test("saving a completed cake celebrates once and saving an unfinished draft stays quiet", () => {
  const s = editor(390, 844);
  const control = (label) =>
    find(s.render(), (n) => n.props?.label === label)[0];
  const burst = () =>
    find(s.render(), (n) => n.type === "SuccessBurst")[0].props.trigger;
  find(
    s.render(),
    (n) => n.props?.accessibilityRole === "radio",
  )[0].props.onPress();
  control("Save sketch").props.onPress();
  assert.equal(burst(), 0);
  find(
    s.render(),
    (n) => n.props?.accessibilityLabel === "Step 5: Message",
  )[0].props.onPress();
  control("Sketch saved").props.onPress();
  assert.equal(burst(), 1);
  control("Sketch saved").props.onPress();
  assert.equal(burst(), 1);
});

test("optional celebration numbers 1, 11 and 100 update the live candles and charge per digit without blocking the next step", () => {
  const s = editor(320, 568);
  let tree = s.render();
  find(
    tree,
    (n) => n.type === "Pressable" && n.props.accessibilityRole === "radio",
  )[0].props.onPress();
  tree = s.render();
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Step 4: Extras",
  )[0].props.onPress();
  tree = s.render();
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Add number candles (optional)",
  )[0].props.onPress();
  for (const age of ["1", "11", "100"]) {
    tree = s.render();
    const input = find(
      tree,
      (n) => n.props?.label === "Your celebration number",
    )[0];
    input.props.onChangeText(age);
    input.props.onFocus({ target: {} });
    tree = s.render();
    const stage = find(tree, (n) => n.type === "CakeStage")[0];
    assert.equal(stage.props.design.digits, age);
    assert.equal(stage.props.writing, true);
    assert.equal(stage.props.focusTarget, "decor");
    assert.equal(stage.props.price, String(3000 + age.length * 100));
    find(tree, (n) => n.props?.label === "Done")[0].props.onPress();
  }
});

test("any occasion can skip number candles; removing them clears the live design and their charge", () => {
  const s = editor(320, 568);
  let tree = s.render();
  find(
    tree,
    (n) => n.type === "Pressable" && n.props.accessibilityRole === "radio",
  )[0].props.onPress();
  tree = s.render();
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Step 4: Extras",
  )[0].props.onPress();
  tree = s.render();
  const toggle = () =>
    find(
      tree,
      (n) => n.props?.accessibilityLabel === "Add number candles (optional)",
    )[0];
  assert.equal(toggle().props.accessibilityState.checked, false);
  assert.equal(
    find(tree, (n) => n.props?.label === "Your celebration number").length,
    0,
  );
  toggle().props.onPress();
  tree = s.render();
  find(
    tree,
    (n) => n.props?.label === "Your celebration number",
  )[0].props.onChangeText("25");
  tree = s.render();
  assert.equal(
    find(tree, (n) => n.type === "CakeStage")[0].props.price,
    "3200",
  );
  toggle().props.onPress();
  tree = s.render();
  const stage = find(tree, (n) => n.type === "CakeStage")[0];
  assert.equal(stage.props.design.digits, "");
  assert.equal(stage.props.price, "3000");
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Step 5: Message",
  )[0].props.onPress();
  tree = s.render();
  find(tree, (n) => n.type === "CakeStage")[0].props.messageEditor.onChangeText(
    "Congratulations Amani",
  );
  tree = s.render();
  const finalStage = find(tree, (n) => n.type === "CakeStage")[0];
  assert.equal(finalStage.props.messageEditor.value, "Congratulations Amani");
  assert.equal(finalStage.props.design.digits, "");
  assert.equal(
    find(tree, (n) => n.props?.testID === "diy-fixed-actions").length,
    1,
  );
});

test("the build sheet displays a capture of the current 3D cake instead of the generic tier drawing", () => {
  const s = editor(430, 932);
  let tree = s.render();
  find(
    tree,
    (n) => n.type === "Pressable" && n.props.accessibilityRole === "radio",
  )[0].props.onPress();
  tree = s.render();
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Step 5: Message",
  )[0].props.onPress();
  tree = s.render();
  const uri = "data:image/png;base64,aGVsbG8=";
  find(tree, (n) => n.type === "CakeStage")[0].props.onPreviewImage(uri);
  tree = s.render();
  find(tree, (n) => n.props?.label === "Review design")[0].props.onPress();
  tree = s.render();
  assert.equal(find(tree, (n) => n.type === "CakeStage").length, 0);
  const sheet = find(tree, (n) => n.props?.testID === "diy-summary")[0];
  const actions = find(sheet, (n) => n.type === "DesignActions")[0];
  assert.ok(actions.props.draft.selections.cake.length);
  assert.equal(find(sheet, (n) => n.type === "TierStackPreview").length, 0);
  assert.equal(
    find(sheet, (n) => n.props?.testID === "diy-build-sheet-preview")[0].props
      .source.uri,
    uri,
  );
});

test("closing search restores the previous step and selected cake", () => {
  const app = editor(390, 844);
  let tree = app.render();
  find(tree, (n) => n.props?.accessibilityRole === "radio")[0].props.onPress();
  tree = app.render();
  const cake = find(tree, (n) => n.type === "CakeStage")[0].props;
  cake.onSearch();
  tree = app.render();
  find(
    tree,
    (n) => n.props?.accessibilityLabel === "Close flavour search",
  )[0].props.onPress();
  tree = app.render();
  assert.equal(
    find(tree, (n) => n.type === "CakeStage")[0].props.name,
    cake.name,
  );
  assert.equal(
    find(tree, (n) => n.props?.accessibilityLabel === "Step 2: Colours")[0]
      .props.accessibilityState.selected,
    true,
  );
});

test("dragging searched flavours or hiding the keyboard retains the same result layout", () => {
  const app = editor(320, 568);
  let tree = app.render();
  assert.equal(
    find(tree, (n) => n.props?.testID === "diy-fixed-search").length,
    0,
  );
  find(tree, (n) => n.type === "CakeStage")[0].props.onSearch();
  tree = app.render();
  const search = find(tree, (n) => n.type === "TextInput")[0];
  assert.equal(search.props.autoFocus, true);
  search.props.onChangeText("Vanilla");
  search.props.onFocus({ target: {} });
  for (const editing of [true, false]) {
    app.keyboardState.editing = editing;
    tree = app.render();
    const scroll = find(tree, (n) => n.type === "TypingScrollView")[0];
    assert.equal(scroll.props.keyboardDismissMode, "none");
    assert.equal(scroll.props.removeClippedSubviews, false);
    const row = find(tree, (n) => n.props?.accessibilityRole === "radio")[0];
    assert.equal(row.props.style({ pressed: false }).width, "100%");
    assert.equal(find(tree, (n) => n.type === "CakeStage").length, 0);
  }
});
