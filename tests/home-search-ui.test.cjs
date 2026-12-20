const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function homeSearch() {
  let query = "",
    tree,
    request = 0;
  const routes = [];
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useRef: () => ({ current: { blur() {} } }),
      useState: (initial) =>
        typeof initial === "boolean"
          ? [false, () => {}]
          : [
              query,
              (next) => {
                query = next;
              },
            ],
    },
    "./SearchPredictions": { SearchPredictions: "Predictions" },
    "./CakeSearchHint": { CakeSearchHint: "CakeSearchHint" },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Keyboard: { dismiss() {} },
      Pressable: "Pressable",
      TextInput: "TextInput",
      View: "View",
      StyleSheet: { create: (styles) => styles },
    },
    "@/components/ui/SearchIcon": { SearchIcon: "SearchIcon" },
    "@/components/ui/search-styles": {
      searchHeight: 44,
      searchStyles: { frame: {}, field: { minHeight: 44 } },
    },
    "@/components/ui/InteractionMotion": { SearchSurface: "View" },
    "@/components/ui/Typography": { Text: "Text" },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: "Icon" },
    "expo-router": { router: { navigate: (route) => routes.push(route) } },
    "@/components/storefront/GlassSurface": { GlassSurface: "Surface" },
    "@/theme/tokens": { tokens: { color: { border: "#eee" } } },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
  };
  const context = {
    exports: {},
    Date: { now: () => ++request },
    require: (name) => {
      assert.ok(name in modules, `Unexpected dependency: ${name}`);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/HomeSearchBar.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText,
    context,
  );
  function find(node, type, label) {
    if (!node || typeof node !== "object") return undefined;
    if (
      node.type === type &&
      (!label || node.props.accessibilityLabel === label)
    )
      return node;
    for (const child of [node.props?.children].flat()) {
      const found = find(child, type, label);
      if (found) return found;
    }
  }
  const render = () => {
    tree = context.exports.HomeSearchBar();
  };
  render();
  return {
    routes,
    hint: () => find(tree, "CakeSearchHint"),
    input: () => find(tree, "TextInput").props,
    type: (value) => {
      find(tree, "TextInput").props.onChangeText(value);
      render();
    },
    press: () => find(tree, "Pressable", "Search products").props.onPress(),
    cancel: () => {
      find(tree, "Pressable", "Cancel search").props.onPress();
      render();
    },
  };
}

test("search fields use compact platform touch heights and allow larger text to grow", () => {
  const source = ts.transpileModule(
    fs.readFileSync("src/components/ui/search-styles.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  for (const [OS, height] of [
    ["ios", 44],
    ["android", 48],
    ["web", 44],
  ]) {
    const context = {
      exports: {},
      require: () => ({
        Platform: { OS },
        StyleSheet: { create: (styles) => styles, hairlineWidth: 0.5 },
      }),
    };
    vm.runInNewContext(source, context);
    const { field, frame } = context.exports.searchStyles;
    assert.equal(field.minHeight, height);
    assert.equal(field.height, undefined);
    assert.equal(frame.borderRadius, height / 2);
  }
});
test("rotating suggestions never replace typed text or become the submitted search", () => {
  const ui = homeSearch();
  assert.ok(ui.hint());
  assert.equal(ui.input().value, "");
  ui.press();
  assert.equal(ui.routes[0].params.search, "");
  ui.type("Lotus");
  assert.equal(ui.hint(), undefined);
  ui.cancel();
  assert.ok(ui.hint());
});

test("Home accepts a query and keyboard Search sends the full trimmed query to results", () => {
  const ui = homeSearch();
  ui.type("  black forest cake  ");
  assert.equal(ui.input().value, "  black forest cake  ");
  assert.equal(ui.input().returnKeyType, "search");
  ui.input().onSubmitEditing();
  assert.equal(ui.routes[0].pathname, "/(tabs)/search");
  assert.equal(ui.routes[0].params.search, "black forest cake");
});

test("Home search button opens results, clears a previous query and supports repeating a search", () => {
  const ui = homeSearch();
  ui.type("Vanilla");
  ui.press();
  ui.press();
  assert.equal(ui.routes[1].params.search, "Vanilla");
  assert.notEqual(
    ui.routes[0].params.searchRequest,
    ui.routes[1].params.searchRequest,
  );
  ui.type("   ");
  ui.press();
  assert.equal(ui.routes[2].params.search, "");
  assert.equal(ui.routes[2].params.focus, "1");
});

test("Cancel search clears the query without navigating", () => {
  const ui = homeSearch();
  ui.type("Vanilla");
  ui.cancel();
  assert.equal(ui.input().value, "");
  assert.equal(ui.routes.length, 0);
});
