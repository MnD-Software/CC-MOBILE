require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  BUDGET_PRESETS,
  cakeBudgetChoices,
  DEFAULT_BUDGET,
  customRequestDetails,
  preferredCakeDate,
  validCakeBudget,
} = require("../src/features/studio/custom-budget.ts");

test("custom cake budgets start at KES 7,400 and allow other whole amounts", () => {
  assert.equal(DEFAULT_BUDGET, "7400");
  for (const amount of [...BUDGET_PRESETS, "7401", "12345", "10000000"]) {
    assert.equal(validCakeBudget(amount), true);
  }
  for (const amount of [
    "",
    "7399",
    "-8000",
    "8000.5",
    "8e3",
    "10000001",
    ["7400"],
  ]) {
    assert.equal(validCakeBudget(amount), false);
  }
});

test("the request shows the chosen budget and date once, before the design notes", () => {
  assert.equal(
    customRequestDetails("  Chocolate roses  ", "12345", "2028-02-29"),
    "Budget: KES 12,345\nPreferred date: 2028-02-29\nChocolate roses",
  );
  assert.equal(preferredCakeDate("2027-02-29"), "");
  assert.equal(
    customRequestDetails("Vanilla cake", DEFAULT_BUDGET, ""),
    "Budget: KES 7,400\nVanilla cake",
  );
});

test("budget picker keeps earlier request amounts, supports every preset and never goes below the starting price", () => {
  const choices = cakeBudgetChoices("12345");
  assert.deepEqual(choices.slice(0, 3), [7400, 7500, 7600]);
  assert.ok(choices.includes(12345));
  assert.ok(BUDGET_PRESETS.every((preset) => choices.includes(Number(preset))));
  assert.ok(
    choices.every(
      (amount, i) =>
        validCakeBudget(String(amount)) && (!i || amount > choices[i - 1]),
    ),
  );
  assert.equal(cakeBudgetChoices("100")[0], 7400);
  assert.equal(choices.at(-1), 10000000);
});

test("budget picker only commits the wheel amount on confirmation and ignores late scroll events", () => {
  const ts = require("typescript");
  const fs = require("node:fs");
  const vm = require("node:vm");
  const state = [];
  let cursor = 0;
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useMemo: (fn) => fn(),
      useState: (initial) => {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [
          state[index],
          (v) => {
            state[index] = typeof v === "function" ? v(state[index]) : v;
          },
        ];
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Keyboard: { dismiss() {} },
      View: "View",
      Pressable: "Pressable",
    },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    "@/components/ui/BottomSheet": { BottomSheet: "Sheet" },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/NumberWheel": { NumberWheel: "Wheel" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "./custom-budget": require("../src/features/studio/custom-budget.ts"),
  };
  const context = {
    exports: {},
    require(name) {
      assert.ok(name in modules, "Unexpected picker dependency " + name);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/studio/CustomCakeBudget.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  const changes = [];
  function render() {
    cursor = 0;
    const root = context.exports.CustomCakeBudget({
      value: "7400",
      onChange: (value) => changes.push(value),
    });
    const sheet = root.props.children.find(
      (child) => child.type === "Sheet",
    ).props;
    return {
      open: root.props.children.find((child) => child.type === "Pressable")
        .props.onPress,
      sheet,
      wheel: sheet.children.find((child) => child.type === "Wheel").props,
    };
  }
  render().open();
  assert.equal(render().sheet.visible, true);
  render().wheel.onChange(1);
  assert.equal(render().sheet.footer.props.label, "Use KES 7,500");
  render().sheet.onClose();
  assert.deepEqual(changes, []);
  render().open();
  assert.equal(render().wheel.value, 0);
  render().wheel.onChange(2);
  const pending = render();
  pending.sheet.footer.props.onPress();
  pending.wheel.onChange(5);
  assert.equal(render().sheet.visible, false);
  assert.deepEqual(changes, ["7600"]);
});
