require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function render(order, summaryOnly = false) {
  let expanded = false;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useState: () => [
        expanded,
        (change) => {
          expanded = change(expanded);
        },
      ],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Pressable",
      StyleSheet: { create: (s) => s },
    },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    "@/components/ui/LoadingImage": { LoadingImage: "Photo" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/features/studio/diy-spec": { parseSpec: () => null },
    "./pickup-details": require("../src/features/commerce/pickup-details.ts"),
    "./contracts": { money: (v) => "KSh " + v, plainText: (v) => v },
  };
  const ctx = { exports: {}, require: (n) => modules[n] };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/OrderItems.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText,
    ctx,
  );
  const flatten = (n) =>
    Array.isArray(n)
      ? n.flatMap(flatten)
      : n && typeof n === "object"
        ? [n, ...flatten(n.props.children)]
        : [n];
  return () => {
    const nodes = flatten(ctx.exports.OrderItems({ order, summaryOnly }));
    return {
      text: nodes
        .filter((v) => typeof v === "string" || typeof v === "number")
        .join(""),
      button: nodes.find((v) => v?.type === "Pressable"),
      photo: nodes.find((v) => v?.type === "Photo"),
      labels: nodes
        .filter((v) => v?.type === "Text")
        .map((v) => v.props.children),
    };
  };
}

test("order rows expand once, preserve options and show the charged breakdown", () => {
  const row = {
    name: "Lotus",
    quantity: 2,
    image: "lotus.jpg",
    line_minor: 600000,
    selection: {
      size: "2 kg",
      variation_attributes: [{ value: "2kg" }, { value: "Vanilla" }],
      message: "Happy birthday",
    },
  };
  const order = {
    total_minor: 619000,
    snapshot: {
      checkout: {
        fulfilment: "delivery",
        requested_at: "2027-04-05T08:00:00Z",
      },
      lines: [
        row,
        { name: "Candle", quantity: 1, line_minor: 10000, selection: {} },
        { name: "Ribbon", quantity: 1, line_minor: 4000, selection: {} },
      ],
      delivery_minor: 10000,
      discount_minor: 5000,
      tax_minor: 12000,
      prices_include_tax: true,
    },
  };
  const view = render(order);
  const first = view();
  assert.match(
    first.text,
    /4 items.*Requested delivery.*EAT.*2 × Lotus.*KSh 6000.*Happy birthday/,
  );
  assert.ok(first.labels.includes("2 kg"));
  assert.ok(first.labels.includes("Vanilla"));
  assert.doesNotMatch(first.text, /Ribbon|2kg|Tax/);
  assert.equal(first.photo.props.source, "lotus.jpg");
  first.button.props.onPress();
  assert.match(
    view().text,
    /Ribbon.*DeliveryKSh 100.*Discount−KSh 50.*Order totalKSh 6190/,
  );
  assert.doesNotMatch(render(order, true)().text, /KSh/);
});
test("summary-only historical data keeps the recorded total without invented prices", () => {
  const result = render({
    items: [{ name: "Cake", quantity: 1, size: "Item" }],
    total_minor: 240000,
  })();
  assert.match(result.text, /1 × CakeOrder totalKSh 2400/);
  assert.equal(result.photo, undefined);
});
