const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const jsx = (type, props) => ({ type, props });
const source = ts.transpileModule(
  fs.readFileSync("src/auth/RestoreSplash.tsx", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;

function renderSplash(connection, waiting, paused = false) {
  let retries = 0;
  const modules = {
    "@/components/ui/BrandSplashArtwork": { BrandSplash: "Splash" },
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
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/components/ui/CakeCityLoader": { CakeCityLoader: "Loader" },
    "@/platform/connectivity": { useConnectivityState: () => connection },
  };
  const context = {
    exports: {},
    require(id) {
      if (id.startsWith("../../assets/")) {
        assert.ok(fs.existsSync("src/auth/" + id));
        return id;
      }
      assert.ok(id in modules, "Unexpected splash dependency: " + id);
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
    context.exports.RestoreSplash({ waiting, paused, retry: () => retries++ }),
  );
  return {
    find: (type) => nodes.find((node) => node.type === type)?.props,
    title: nodes.find((n) => n.props.accessibilityRole === "header")?.props
      .children,
    retries: () => retries,
  };
}

test("a slow launch retains the same splash without a product gallery", () => {
  const view = renderSplash("online", false);
  assert.ok(view.find("Splash"));
  assert.ok(view.find("Loader"));
  assert.equal(view.find("ScrollView"), undefined);
  assert.equal(view.find("Button"), undefined);
});

test("only confirmed disconnection shows offline and server backoff hides retry", () => {
  const offline = renderSplash("offline", true);
  assert.equal(offline.title, "You're offline");
  offline.find("Button").onPress();
  assert.equal(offline.retries(), 1);
  const busy = renderSplash("unknown", true, true);
  assert.equal(busy.title, "Reconnecting");
  assert.equal(busy.find("Button"), undefined);
  assert.ok(renderSplash("online", true).find("Button"));
});
