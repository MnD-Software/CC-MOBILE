const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const rn = require("react-native-web");

function header(count, withActions, search) {
  const src = fs.readFileSync("src/components/ui/Commerce.tsx", "utf8");
  const fragment = src.slice(
    src.indexOf("export function IconButton("),
    src.indexOf("export function Screen("),
  );
  const context = {
    exports: {},
    require,
    ...rn,
    ui: { icon: {} },
    useThemedStyles: (s) => s,
    useTheme: () => ({ colors: {} }),
    useReducedMotion: () => true,
    useRef: React.useRef,
    useEffect: React.useEffect,
    Ionicons: () => null,
    CakeCartIcon: () => React.createElement(rn.Text, null, "Cake cart"),
    ProfileAvatarButton: () =>
      React.createElement(rn.Text, null, "Profile photo"),
    useBag: (selector) => selector({ lines: [{ quantity: count }] }),
    NeonDiyShortcut: () => React.createElement(rn.Text, null, "DIY"),
  };
  vm.runInNewContext(
    ts.transpileModule(fragment, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText,
    context,
  );
  return renderToStaticMarkup(
    React.createElement(context.exports.CommerceBrowseHeader, {
      brand: React.createElement(rn.Text, null, "Cake City"),
      right: withActions
        ? React.createElement(rn.Text, null, "Celebrations")
        : null,
      children: search
        ? React.createElement(rn.Text, null, "Search cakes")
        : null,
    }),
  );
}

test("browse screens have a single cart on the top row, even without a search field", () => {
  for (const [actions, search] of [
    [true, true],
    [true, false],
    [false, false],
  ]) {
    const html = header(1, actions, search);
    assert.equal(html.match(/Shopping bag, 1 item"/g)?.length, 1);
    assert.equal(html.match(/Cake cart/g)?.length, 1);
    assert.ok(html.indexOf("DIY") < html.indexOf("Shopping bag"));
    if (actions) {
      assert.ok(html.indexOf("Celebrations") < html.indexOf("Shopping bag"));
      assert.ok(html.indexOf("Shopping bag") < html.indexOf("Profile photo"));
    }
    if (search)
      assert.ok(html.indexOf("Shopping bag") < html.indexOf("Search cakes"));
  }
});

test("cart badge caps large counts visually while announcing the exact quantity", () => {
  const html = header(132, true, true);
  assert.match(html, /Shopping bag, 132 items/);
  assert.match(html, />99\+</);
});
