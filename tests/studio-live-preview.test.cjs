require("./register.cjs");
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  vm = require("node:vm");
const jsx = (type, props) => ({ type, props });
function findAll(node, predicate) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap((n) => findAll(n, predicate));
  return [
    ...(predicate(node) ? [node] : []),
    ...findAll(node.props?.children, predicate),
    ...findAll(node.props?.extraControls, predicate),
  ];
}
function loadFunctions(file, names, context) {
  const ast = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const source =
    ast.statements
      .filter(
        (n) => ts.isFunctionDeclaration(n) && names.includes(n.name?.text),
      )
      .map((n) => n.getText(ast).replace(/^export /, ""))
      .join("\n") +
    "\n" +
    names.map((n) => `exports.${n}=${n};`).join("\n");
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    context,
  );
  return context.exports;
}
function studio() {
  let index = 0,
    slots = [],
    active = true;
  const props = {
    image: "https://example.com/cake.jpg",
    name: "Milky Caramel",
    colour: "#FFF8EE",
    message: "",
    candles: false,
    price: "KES 4,400",
  };
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    useTheme: () => ({
      colors: {
        surface: "#FFF",
        surfaceRaised: "#F8F3F6",
        border: "#DDD",
        ink: "#221",
        muted: "#665",
        brandStrong: "#B80068",
        brandLight: "#FDE",
      },
    }),
    useWindowDimensions: () => ({ height: 844 }),
    useMotionAccessibilityPreference: () => ({ reduceMotion: false }),
    useScreenActive: () => active,
    useCameraPermissions: () => [
      { granted: true },
      async () => ({ granted: true }),
    ],
    useToast: () => () => {},
    CameraView: "CameraView",
    useDeviceTier: () => "full",
    useState: (v) => {
      const n = index++;
      if (!(n in slots)) slots[n] = v;
      return [
        slots[n],
        (v) => (slots[n] = typeof v === "function" ? v(slots[n]) : v),
      ];
    },
    useRef: (v) => {
      const n = index++;
      return (slots[n] ??= { current: v });
    },
    useMemo: (fn) => fn(),
    cakeSceneConfig: (x) => x,
    cakeScene: () => "<canvas/>",
    sceneHtml: () => "<canvas/>",
    performHaptic: () => {},
    Pressable: "Pressable",
    View: "View",
    Text: "Text",
    TextInput: "TextInput",
    GlassSurface: "GlassSurface",
    StageControl: "StageControl",
    LoadingImage: "LoadingImage",
    CakeElevation: "CakeElevation",
    searchHeight: 44,
    searchStyles: { frame: { borderWidth: 1 } },
    ModelScene: "ModelScene",
    BottomSheet: "BottomSheet",
  };
  const { CakeStage, stageHeight } = loadFunctions(
    "src/features/studio/CakeStage.tsx",
    ["CakeStage", "stageHeight"],
    context,
  );
  return {
    props,
    stageHeight,
    render() {
      index = 0;
      return CakeStage(props);
    },
    inactive() {
      active = false;
    },
  };
}
test("camera preview keeps the model interactive, excludes snapshots and stops off screen", async () => {
  const s = studio();
  const control = (label) =>
    findAll(s.render(), (n) => n.props?.label === label)[0].props;
  assert.equal(findAll(s.render(), (n) => n.type === "CameraView").length, 0);
  control("Enlarge preview").onPress();
  await control("Preview cake with camera").onPress();
  const tree = s.render();
  assert.equal(findAll(tree, (n) => n.type === "CameraView").length, 1);
  const scenes = findAll(tree, (n) => n.type === "ModelScene");
  assert.equal(scenes.length, 1);
  assert.equal(scenes[0].props.transparent, true);
  assert.equal(scenes[0].props.onPreviewImage, undefined);
  s.inactive();
  assert.equal(findAll(s.render(), (n) => n.type === "CameraView").length, 0);
});

test("DIY is live 3D only, with scissors and enlarge controls and no Real cake option", () => {
  const s = studio();
  let tree = s.render();
  assert.equal(findAll(tree, (n) => n.type === "ModelScene").length, 1);
  assert.equal(findAll(tree, (n) => n.type === "LoadingImage").length, 0);
  // No Real cake tab or photo switch anywhere.
  assert.equal(
    findAll(tree, (n) =>
      /Real cake|bakery photo/i.test(
        String(n.props?.label ?? n.props?.accessibilityLabel ?? ""),
      ),
    ).length,
    0,
  );
  // The scissors (inside layers) sit beside the enlarge button inline.
  const scissors = findAll(
    tree,
    (n) => n.props?.label === "Show inside layers",
  );
  assert.equal(scissors.length, 1);
  assert.equal(
    findAll(tree, (n) => n.props?.label === "Enlarge preview").length,
    1,
  );
  scissors[0].props.onPress();
  tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.slice,
    true,
  );
  s.props.colour = "#EEAACC";
  tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.colour,
    "#EEAACC",
  );
});
test("the compact studio can switch to overhead view and back to a cutaway without opening a sheet", () => {
  const s = studio();
  const control = (label) =>
    findAll(s.render(), (n) => n.props?.label === label)[0].props;
  const scene = () =>
    findAll(s.render(), (n) => n.type === "ModelScene")[0].props.config;
  control("View from the top").onPress();
  assert.equal(scene().view, "top");
  assert.equal(scene().slice, false);
  control("Show inside layers").onPress();
  assert.equal(scene().view, "orbit");
  assert.equal(scene().slice, true);
  assert.equal(scene().flavour, "Milky Caramel");
  const serve = (label) =>
    findAll(
      s.render(),
      (n) => n.props?.accessibilityLabel === label,
    )[0].props.onPress();
  serve("Serve slice on plate");
  assert.equal(scene().served, true);
  serve("Return slice to cake");
  assert.equal(scene().served, false);
});
test("full preview never mounts a second GPU scene and pauses motion away from the screen", () => {
  const s = studio();
  let tree = s.render();
  findAll(tree, (n) => n.props?.label === "Enlarge preview")[0].props.onPress();
  tree = s.render();
  assert.equal(findAll(tree, (n) => n.type === "ModelScene").length, 1);
  assert.equal(
    findAll(tree, (n) => n.type === "BottomSheet")[0].props.visible,
    true,
  );
  findAll(tree, (n) => n.type === "BottomSheet")[0].props.onClose();
  s.inactive();
  tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.reduceMotion,
    true,
  );
  assert.equal(s.stageHeight(568, false), 112);
  assert.equal(s.stageHeight(844, false), 180);
});
test("lost renderer retries in lite mode and keeps only a matching design image", () => {
  const s = studio();
  const scene = () => findAll(s.render(), (n) => n.type === "ModelScene")[0];
  scene().props.onPreviewImage("data:image/png;base64,AAAA");
  scene().props.onUnavailable();
  assert.equal(scene().props.config.quality, "lite");
  scene().props.onUnavailable();
  const tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "LoadingImage")[0].props.source.uri,
    "data:image/png;base64,AAAA",
  );
  assert.equal(
    findAll(tree, (n) => n.props?.label === "Show inside layers").length,
    0,
  );
  s.props.message = "Happy birthday";
  assert.equal(findAll(s.render(), (n) => n.type === "LoadingImage").length, 0);
  assert.equal(
    findAll(s.render(), (n) => n.type === "CakeElevation")[0].props.config
      .message,
    "Happy birthday",
  );
  findAll(
    tree,
    (n) => n.props?.label === "Retry 3D preview",
  )[0].props.onPress();
  assert.equal(scene().props.config.message, "Happy birthday");
});
test("typing pauses the live cake without changing its current design", () => {
  const s = studio();
  s.props.paused = true;
  let tree = s.render();
  const scene = findAll(tree, (n) => n.type === "ModelScene")[0];
  assert.equal(scene.props.config.reduceMotion, true);
  assert.equal(scene.props.config.colour, s.props.colour);
  s.props.paused = false;
  tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.reduceMotion,
    false,
  );
});

test("the cake itself accepts typing, faces its icing toward the customer and keeps a single live scene", () => {
  const s = studio();
  s.props.messageEditor = {
    value: "",
    onChangeText: (value) => {
      s.props.message = value;
      s.props.messageEditor.value = value;
    },
  };
  s.props.writing = true;
  s.props.focusTarget = "message";
  let tree = s.render();
  const input = findAll(tree, (n) => n.type === "TextInput")[0];
  assert.equal(input.props.style.color, "#221");
  assert.equal(input.props.accessibilityLabel, "Message on your cake");
  assert.equal(input.props.disableFullscreenUI, true);
  input.props.onChangeText("Happy Birthday Amani");
  tree = s.render();
  const scenes = findAll(tree, (n) => n.type === "ModelScene");
  assert.equal(scenes.length, 1);
  assert.equal(scenes[0].props.config.message, "Happy Birthday Amani");
  assert.equal(scenes[0].props.config.view, "message");
  assert.equal(scenes[0].props.config.slice, false);
  assert.equal(scenes[0].props.config.reduceMotion, false);
});

test("Message retains the pencil, layers, enlarge, top view and size guide without a touch-blocking textbox", () => {
  const s = studio();
  s.props.messageEditor = { value: "Happy Birthday" };
  s.props.message = "Happy Birthday";
  let finished = 0,
    focused = 0;
  s.props.onFinishWriting = () => {
    finished++;
  };
  let tree = s.render();
  const input = findAll(tree, (n) => n.type === "TextInput")[0];
  assert.ok(input.props.style.minHeight >= 44);
  assert.equal(input.props.style.color, "#221");
  assert.notEqual(input.props.caretHidden, true);
  assert.equal(input.props.style.position, undefined);
  input.props.ref.current = {
    focus() {
      focused++;
    },
  };
  const pencil = findAll(
    tree,
    (n) => n.props?.label === "Write on your cake",
  )[0];
  assert.equal(pencil.props.icon, "pencil");
  pencil.props.onPress();
  assert.equal(focused, 1);
  s.props.message = "Happy Birthday";
  tree = s.render();
  s.props.writing = true;
  const editing = findAll(s.render(), (n) => n.type === "TextInput")[0];
  assert.equal(editing.props.value, "Happy Birthday");
  assert.equal(editing.props.ref, input.props.ref);
  assert.equal(editing.props.selectionColor, "#B80068");
  s.props.writing = false;
  findAll(
    tree,
    (n) => n.props?.label === "Show inside layers",
  )[0].props.onPress();
  tree = s.render();
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.slice,
    true,
  );
  findAll(tree, (n) => n.props?.label === "Enlarge preview")[0].props.onPress();
  tree = s.render();
  assert.equal(findAll(tree, (n) => n.type === "ModelScene").length, 1);
  assert.equal(
    findAll(tree, (n) => n.props?.label === "Show real size guide").length,
    1,
  );
  assert.equal(
    findAll(tree, (n) => n.props?.label === "View from the top").length,
    1,
  );
  assert.equal(finished, 2);
});
test("the navbar keeps its glass behind the controls and respects accessibility settings", () => {
  const colors = { surface: "#FFFFFF", glass: "rgba(255,255,255,0.82)" };
  const target = { current: {} };
  for (const [
    OS,
    Version,
    isDark,
    solid,
    highContrast,
    expected,
    api = true,
    enabled = true,
  ] of [
    ["ios", 26, true, false, false, "GlassView"],
    ["ios", 26, false, false, false, "GlassView"],
    ["ios", 26, true, false, false, "BlurView", false],
    ["ios", 26, false, false, false, "BlurView", true, false],
    ["ios", 18, true, false, false, "BlurView"],
    ["ios", 18, false, false, false, "BlurView"],
    ["android", 34, false, false, false, "BlurView"],
    ["android", 30, false, false, false, "tint"],
    ["ios", 26, true, true, false, "solid"],
    ["ios", 26, false, false, true, "solid"],
    ["android", 34, false, false, true, "solid"],
  ]) {
    const { GlassMaterial } = loadFunctions(
      "src/components/ui/FloatingGlass.tsx",
      ["GlassMaterial"],
      {
        exports: {},
        require: () => ({ jsx, jsxs: jsx }),
        useState: () => [solid, () => {}],
        useEffect: () => {},
        useTheme: () => ({ colors, highContrast, isDark }),
        Platform: { OS, Version },
        StyleSheet: { absoluteFill: {} },
        View: "View",
        GlassView: "GlassView",
        isLiquidGlassAvailable: () => Version >= 26 && enabled,
        isGlassEffectAPIAvailable: () => api,
        BlurView: "BlurView",
        LinearGradient: "Gradient",
      },
    );
    const tree = GlassMaterial({
      blurTarget: target,
      radius: 32,
      solid,
    });
    assert.equal(tree.props.pointerEvents, "none");
    const effects = findAll(tree, (node) =>
      ["GlassView", "BlurView"].includes(node.type),
    );
    if (expected === "solid" || expected === "tint") {
      assert.equal(effects.length, 0);
      const fill = expected === "solid" ? tree : tree.props.children.at(-1);
      const color = fill.props.style.at(-1).backgroundColor;
      if (expected === "solid") assert.equal(color, colors.surface);
      else assert.match(color, /^rgba\(255,255,255,0\.72\)$/);
    } else {
      assert.equal(effects.length, 1);
      assert.equal(effects[0].type, expected);
      if (expected === "GlassView") {
        assert.equal(tree.props.glassEffectStyle, "clear");
        assert.equal(tree.props.style.at(-1).borderRadius, 32);
        assert.equal(tree.props.style.at(-1).borderCurve, "circular");
        assert.equal(tree.props.colorScheme, isDark ? "dark" : "light");
        assert.equal(tree.props.tintColor, undefined);
        assert.equal(tree.props.children, undefined);
      } else if (OS === "ios") {
        assert.equal(tree, effects[0]);
        assert.equal(tree.props.intensity, 42);
        assert.equal(
          tree.props.tint,
          isDark
            ? "systemUltraThinMaterialDark"
            : "systemUltraThinMaterialLight",
        );
        assert.equal(tree.props.children, undefined);
      }
      if (OS === "android") assert.equal(effects[0].props.blurTarget, target);
    }
  }
});
test("Home has no DIY promo in the loaded or fallback catalogue", () => {
  const source = fs.readFileSync(
    "src/features/commerce/HomeScreen.tsx",
    "utf8",
  );
  assert.doesNotMatch(source, /CakePlaygroundLink/);
  assert.equal((source.match(/<OccasionRail /g) || []).length, 3);
});
test("Home occasions expand in place, keep readable labels and preserve Shop and Simba actions", () => {
  const {
    homeLayout,
    occasionGap,
  } = require("../src/features/commerce/home-layout.ts");
  const routes = [];
  const occasionIdeas = [
    "Birthday",
    "Wedding",
    "Baby shower",
    "Graduation",
    "Anniversary",
    "Pink Simba",
  ].map((title) => ({
    title,
    query: title.toLowerCase(),
    id: title.toLowerCase().replace(" ", "-"),
  }));
  const { OccasionRail, HomeSectionTitle } = loadFunctions(
    "src/features/commerce/HomeScreen.tsx",
    ["OccasionRail", "HomeSectionTitle"],
    {
      exports: {},
      require: () => ({ jsx, jsxs: jsx }),
      occasionGap,
      occasionIdeas,
      router: { push: (route) => routes.push(route) },
      useTheme: () => ({ colors: {} }),
      useThemedStyles: () => ({}),
      baseStyles: {},
      View: "View",
      Pressable: "Pressable",
      Text: "Text",
      Ionicons: "Icon",
      ScrollView: "ScrollView",
      LoadingImage: "Image",
    },
  );
  let expanded = false;
  const render = (width = 430) =>
    OccasionRail({
      layout: homeLayout(width, 932, 1),
      expanded,
      onToggle: () => {
        expanded = !expanded;
      },
      openSimba: () => routes.push("Simba"),
    }).props.children;
  const action = (heading) => HomeSectionTitle(heading.props).props.children[1];
  const [heading, rail] = render();
  assert.equal(rail.type, "ScrollView");
  assert.equal(action(heading).props.accessibilityState.expanded, false);
  action(heading).props.onPress();
  const [openHeading, grid] = render();
  assert.equal(grid.type, "View");
  assert.equal(grid.props.children.length, 6);
  for (const label of findAll(grid, (n) => n.type === "Text")) {
    assert.ok(!label.props.adjustsFontSizeToFit);
    assert.equal(label.props.numberOfLines, undefined);
  }
  grid.props.children[2].props.onPress();
  grid.props.children[5].props.onPress();
  assert.equal(routes[0].params.search, "baby shower");
  assert.equal(routes[1], "Simba");
  assert.equal(action(openHeading).props.accessibilityState.expanded, true);
  action(openHeading).props.onPress();
  assert.equal(render()[1].type, "ScrollView");
  assert.equal(action(render(600)[0]), null);
});
test("carousel badges keep the text and icon together on a contrasting solid surface", () => {
  const baseStyles = { dealPill: {}, dealPillText: {} };
  const { DealSlide } = loadFunctions(
    "src/features/commerce/HomeScreen.tsx",
    ["DealSlide"],
    {
      exports: {},
      require: () => ({ jsx, jsxs: jsx }),
      baseStyles,
      Pressable: "Pressable",
      LinearGradient: "Gradient",
      Text: "Text",
      View: "View",
      Ionicons: "Icon",
      StyleSheet: { absoluteFill: {} },
      isDealsAndSteals: (p) => p.deal,
      plainText: (v) => v,
      carouselProductTitle: (p) => p.name,
      productPrice: () => null,
    },
  );
  for (const deal of [true, false]) {
    const tree = DealSlide({ product: { name: "Lotus", images: [], deal } });
    const pill = findAll(
      tree,
      (n) => n.props?.style?.[0] === baseStyles.dealPill,
    )[0];
    const [icon, label] = pill.props.children;
    assert.equal(icon.props.color, label.props.style[1].color);
    assert.equal(
      label.props.children,
      deal ? "Deals & Steals" : "Signature Cakes",
    );
    assert.equal(
      pill.props.style[1].backgroundColor,
      deal ? "#B80068" : "#FFF2F8",
    );
    assert.equal(icon.props.color, deal ? "#FFFFFF" : "#80104A");
  }
});
test("shared cards have a solid theme surface without overlays", () => {
  for (const surface of ["#FFFFFF", "#1D1D20"]) {
    const { GlassSurface } = loadFunctions(
      "src/components/storefront/GlassSurface.tsx",
      ["GlassSurface"],
      {
        exports: {},
        require: () => ({ jsx, jsxs: jsx }),
        View: "View",
        useTheme: () => ({ colors: { surface, border: "#888888" } }),
        baseStyles: { surface: { overflow: "hidden" } },
      },
    );
    const tree = GlassSurface({ children: "Content", style: { padding: 10 } });
    assert.equal(tree.type, "View");
    assert.equal(tree.props.children, "Content");
    assert.equal(
      Object.assign({}, ...tree.props.style).backgroundColor,
      surface,
    );
    assert.equal(Object.assign({}, ...tree.props.style).padding, 10);
  }
});
test("the enlarged preview adds a real-size guide and a top view", () => {
  const s = studio();
  s.props.caption = "Ø 26 cm · 2 kg · serves 20";
  s.props.design = { shape: "square", tierColours: ["#FFFFFF", "#F7B6D2"] };
  let tree = s.render();
  // The compact strip keeps only the slice and enlarge controls.
  assert.equal(
    findAll(tree, (n) => n.props?.label === "Show real size guide").length,
    0,
  );
  assert.equal(
    findAll(tree, (n) => n.type === "ModelScene")[0].props.config.shape,
    "square",
  );
  findAll(tree, (n) => n.props?.label === "Enlarge preview")[0].props.onPress();
  tree = s.render();
  findAll(
    tree,
    (n) => n.props?.label === "Show real size guide",
  )[0].props.onPress();
  tree = s.render();
  findAll(
    tree,
    (n) => n.props?.label === "View from the top",
  )[0].props.onPress();
  tree = s.render();
  const config = findAll(tree, (n) => n.type === "ModelScene")[0].props.config;
  assert.equal(config.guide, true);
  assert.equal(config.view, "top");
  assert.ok(
    findAll(tree, (n) => String(n.props?.children ?? "").includes("serves 20"))
      .length,
  );
});

test("iOS floating glass keeps a clear center with reflections only along the rim", () => {
  for (const isDark of [true, false]) {
    const { FloatingGlass } = loadFunctions(
      "src/components/ui/FloatingGlass.tsx",
      ["FloatingGlass"],
      {
        exports: {},
        require: () => ({ jsx, jsxs: jsx }),
        Platform: { OS: "ios" },
        View: "View",
        LinearGradient: "Highlight",
        GlassMaterial: "Material",
        StyleSheet: { absoluteFill: {} },
        useTheme: () => ({ isDark }),
      },
    );
    const [base, highlight] = FloatingGlass({ solid: false }).props.children;
    assert.equal(base.type, "Material");
    assert.equal(highlight.props.locations.join(","), "0,0.05,0.95,1");
    for (const stop of highlight.props.colors.slice(1, 3)) {
      assert.equal(stop, "rgba(255,255,255,0)");
    }
    assert.equal(FloatingGlass({ solid: true }).props.children[1], false);
  }
});

test("only the live DIY editor starts auto-rotation, including full screen", () => {
  const s = studio();
  const config = () =>
    findAll(s.render(), (n) => n.type === "ModelScene")[0].props.config;
  assert.equal(config().autoRotate, true);
  s.props.reviewHeight = 132;
  assert.equal(config().autoRotate, false);
  delete s.props.reviewHeight;
  s.props.writing = true;
  assert.equal(config().autoRotate, false);
  s.props.writing = false;
  findAll(
    s.render(),
    (n) => n.props?.label === "Enlarge preview",
  )[0].props.onPress();
  assert.equal(config().autoRotate, true);
  s.inactive();
  assert.equal(config().reduceMotion, true);
});
