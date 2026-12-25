const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const jsx = (type, props) => ({ type, props });
const source = ts.transpileModule(
  fs.readFileSync("src/auth/RestoreGallery.tsx", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;

function gallery(connection, waiting, paused = false) {
  const scrolls = [];
  let retries = 0;
  const modules = {
    react: {
      useRef: () => ({ current: { scrollTo: (page) => scrolls.push(page) } }),
      useState: () => [0, () => {}],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      StyleSheet: { create: (value) => value },
      ScrollView: "ScrollView",
      View: "View",
      Pressable: "Pressable",
      useWindowDimensions: () => ({ width: 320, height: 568 }),
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 24, bottom: 10, left: 0, right: 0 }),
    },
    "expo-image": { Image: "Image" },
    "expo-linear-gradient": { LinearGradient: "Gradient" },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/CakeCityLoader": { CakeCityLoader: "Loader" },
    "@/features/account/PinkSimba": { PinkSimbaPortrait: "Simba" },
    "@/platform/connectivity": { useConnectivityState: () => connection },
    "@/design/useReducedMotion": { useReducedMotion: () => true },
  };
  const context = {
    exports: {},
    require(id) {
      if (id.startsWith("../../assets/")) {
        assert.ok(fs.existsSync("src/auth/" + id));
        return id;
      }
      assert.ok(id in modules, "Unexpected gallery dependency: " + id);
      return modules[id];
    },
  };
  vm.runInNewContext(source, context);
  const nodes = [];
  function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node?.props) return;
    nodes.push(node);
    visit(node.props.children);
  }
  visit(
    context.exports.RestoreGallery({ waiting, paused, retry: () => retries++ }),
  );
  return {
    find: (type) => nodes.find((node) => node.type === type)?.props,
    title: nodes.find((n) => n.props.accessibilityRole === "header").props
      .children,
    images: nodes.filter((n) => n.type === "Image").map((n) => n.props.source),
    scrolls,
    retries: () => retries,
  };
}

test("slow startup uses local photography and never calls a connected phone offline", () => {
  const view = gallery("online", false);
  assert.equal(view.title, "Welcome back");
  assert.equal(view.find("Button"), undefined);
  assert.equal(
    view.images.filter((path) => path.includes("/signature/")).length,
    6,
  );
  view.find("Pressable").onPress();
  assert.equal(view.scrolls[0].x, 272);
  assert.equal(view.scrolls[0].animated, false);
});

test("only confirmed disconnection shows offline and server backoff hides retry", () => {
  const offline = gallery("offline", true);
  assert.equal(offline.title, "You're offline");
  offline.find("Button").onPress();
  assert.equal(offline.retries(), 1);
  const busy = gallery("unknown", true, true);
  assert.equal(busy.title, "Reconnecting");
  assert.equal(busy.find("Button"), undefined);
  assert.ok(gallery("online", true).find("Button"));
});
