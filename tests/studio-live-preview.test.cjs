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
test("failed GPU shows a plain product photo, without the slice control", () => {
  const s = studio();
  let tree = s.render();
  findAll(tree, (n) => n.type === "ModelScene")[0].props.onUnavailable();
  tree = s.render();
  assert.equal(findAll(tree, (n) => n.type === "ModelScene").length, 0);
  assert.equal(findAll(tree, (n) => n.type === "LoadingImage").length, 1);
  assert.equal(
    findAll(tree, (n) => n.props?.label === "Show inside layers").length,
    0,
  );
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
  assert.equal(input.props.style.color, "transparent");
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
  assert.equal(
    input.props.style.width,
    1,
    "the canvas keeps its drag and pinch surface",
  );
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
  findAll(
    tree,
    (n) => n.props?.accessibilityLabel === "Change message",
  )[0].props.onPress();
  assert.equal(focused, 2);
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
  for (const [OS, Version, liquidGlass, solid, highContrast, expected] of [
    ["ios", 26, true, false, false, "GlassView"],
    ["ios", 18, false, false, false, "BlurView"],
    ["android", 34, false, false, false, "BlurView"],
    ["android", 30, false, false, false, "tint"],
    ["ios", 26, true, true, false, "solid"],
    ["android", 34, false, false, true, "solid"],
  ]) {
    const { BarGlass } = loadFunctions(
      "src/components/storefront/FloatingTabBar.tsx",
      ["BarGlass"],
      {
        exports: {},
        require: () => ({ jsx, jsxs: jsx }),
        useState: () => [solid, () => {}],
        useEffect: () => {},
        useTheme: () => ({ colors, highContrast, isDark: false }),
        Platform: { OS, Version },
        StyleSheet: { absoluteFill: {} },
        liquidGlass,
        View: "View",
        GlassView: "GlassView",
        BlurView: "BlurView",
      },
    );
    const tree = BarGlass({ blurTarget: target, docked: OS === "android" });
    assert.equal(tree.props.pointerEvents, "none");
    const effects = findAll(tree, (node) =>
      ["GlassView", "BlurView"].includes(node.type),
    );
    if (expected === "solid" || expected === "tint") {
      assert.equal(effects.length, 0);
      const fill = expected === "solid" ? tree : tree.props.children.at(-1);
      assert.equal(
        fill.props.style.at(-1).backgroundColor,
        expected === "solid" ? colors.surface : colors.glass,
      );
    } else {
      assert.equal(effects.length, 1);
      assert.equal(effects[0].type, expected);
      if (OS === "android") assert.equal(effects[0].props.blurTarget, target);
    }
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
