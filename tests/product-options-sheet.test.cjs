require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  ts = require("typescript"),
  vm = require("node:vm");

// Exercise the actual sheet JSX and its handlers without mounting the networked screen.
function sheet(overrides = {}) {
  const file = "src/features/commerce/ProductScreen.tsx";
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let node;
  function visit(n) {
    if (
      ts.isJsxElement(n) &&
      n.openingElement.tagName.getText(source) === "BottomSheet"
    )
      node = n;
    ts.forEachChild(n, visit);
  }
  visit(source);
  assert.ok(node);
  const events = [];
  const context = {
    exports: {},
    require,
    BottomSheet: "BottomSheet",
    View: "View",
    Text: "Text",
    Button: "Button",
    Feedback: "Feedback",
    Pressable: "Pressable",
    variationOpen: true,
    cake: { name: "Chocolate cake" },
    plainText: (s) => s,
    colors: {},
    styles: {},
    variationRequired: true,
    selectedVariationLabel: "2kg",
    price: 4200,
    canAddToBag: true,
    selectedVariationId: 1,
    variations: [{ id: 1 }, { id: 2 }, { id: 3 }],
    variationById: new Map([
      [1, { price: 4200, is_in_stock: true, is_purchasable: true }],
      [2, { price: 5000, is_in_stock: false, is_purchasable: true }],
    ]),
    liveVariationPrice: (v) => v.price,
    money: (n) => `KES ${n}`,
    variationLabel: (_, v) => `Size ${v.id}`,
    liveVariations: { isFetching: false, isError: false },
    setSelectedVariationId: (id) => events.push(["select", id]),
    setVariationOpen: (value) => events.push(["open", value]),
    addCake: () => events.push(["add"]),
    ...overrides,
  };
  const code = ts.transpileModule(
    "exports.render=()=>(" + node.getText(source) + ");",
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(code, context);
  return { tree: context.exports.render(), events };
}
function all(node, type) {
  if (!node || typeof node !== "object") return [];
  return [node.type === type ? node : []]
    .flat()
    .concat(
      [node.props?.children, node.props?.footer]
        .flat(Infinity)
        .flatMap((child) => all(child, type)),
    );
}

test("options stay open after selecting a live variant; unavailable and unconfirmed variants cannot be selected", () => {
  const { tree, events } = sheet();
  const choices = all(tree, "Pressable");
  assert.equal(choices.length, 3);
  assert.equal(choices[0].props.disabled, false);
  assert.equal(choices[0].props.accessibilityState.checked, true);
  assert.equal(choices[1].props.disabled, true);
  assert.equal(choices[2].props.disabled, true);
  choices[0].props.onPress();
  assert.deepEqual(events, [["select", 1]]);
  const action = all(tree, "Button")[0];
  assert.equal(action.props.label, "Add to bag · KES 4200");
  action.props.onPress();
  assert.deepEqual(events, [["select", 1], ["add"]]);
});
test("options cannot be added while variant prices are refreshing, but fixed-price packages remain usable", () => {
  const pending = sheet({
    liveVariations: { isFetching: true, isError: false },
  }).tree;
  assert.equal(all(pending, "Button")[0].props.disabled, true);
  assert.ok(all(pending, "Pressable").every((n) => n.props.disabled));
  const fixed = sheet({
    variationRequired: false,
    selectedVariationLabel: null,
    liveVariations: { isFetching: true, isError: false },
  }).tree;
  assert.equal(all(fixed, "Pressable").length, 0);
  assert.equal(all(fixed, "Button")[0].props.disabled, false);
});
