const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function club(overrides = {}) {
  const data = {
    points: 168,
    tier: "Gold",
    coupons: [],
    redemption_available: true,
    debt: 0,
    rules: {
      minimum_redemption: 100,
      point_value_kes: 1,
      minimum_order_multiple: 4,
      expiry_days: 365,
    },
    ...overrides,
  };
  const calls = [],
    hooks = [];
  let index = 0;
  const element = (type, props) => ({ type, props });
  const modules = {
    react: {
      useState: (initial) => {
        const i = index++;
        if (!(i in hooks)) hooks[i] = initial;
        return [hooks[i], (value) => (hooks[i] = value)];
      },
      useRef: (initial) => (hooks[index++] ??= { current: initial }),
      useCallback: (f) => f,
      useEffect: () => {},
    },
    "react/jsx-runtime": { jsx: element, jsxs: element, Fragment: "fragment" },
    "react-native": {
      View: "view",
      Pressable: "press",
      useWindowDimensions: () => ({ fontScale: 1 }),
    },
    "expo-crypto": { randomUUID: () => "request-id" },
    "expo-router": { useFocusEffect: () => {} },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: { id: "member" } }) },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@tanstack/react-query": {
      useQueryClient: () => ({}),
      useQuery: () => ({ data }),
      useMutation: () => ({ mutate: (v) => calls.push(v) }),
    },
    "./ClubAppearance": { useCardColour: () => ({}) },
    "./milestones": { clubMilestones: () => [], milestoneProgress: () => null },
    "@/features/commerce/contracts": { money: (v) => "KSh " + v },
    "@/components/ui/BottomSheet": { BottomSheet: "sheet" },
    "@/components/ui/NumberWheel": { NumberWheel: "wheel" },
    "@/components/ui/Button": { Button: "button" },
    "./ClubTools": { ClubTools: "tools" },
  };
  function component(name) {
    const context = { exports: {}, require: (id) => modules[id] ?? {} };
    vm.runInNewContext(
      ts.transpileModule(
        fs.readFileSync("src/features/account/" + name + ".tsx", "utf8"),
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
    return context.exports[name];
  }
  const page = component("ClubMembership"),
    tools = component("ClubTools");
  function find(node, type) {
    if (!node || typeof node !== "object") return;
    if (node.type === type) return node.props;
    for (const child of [node.props?.children].flat(2)) {
      const result = find(child, type);
      if (result) return result;
    }
  }
  function render() {
    index = 0;
    const row = tools(find(page({ walletScope: "member" }), "tools"));
    return { open: find(row, "press").onPress, sheet: find(row, "sheet") };
  }
  render().open();
  return { sheet: () => render().sheet, find, calls };
}
test("Club points guide changes to the picker in the same open sheet and spends only on confirmation", () => {
  const ui = club();
  const guide = ui.sheet();
  assert.equal(guide.title, "How Club points work");
  assert.equal(guide.footer.props.label, "Choose points to use");
  guide.footer.props.onPress();
  const reward = ui.sheet();
  assert.equal(reward.title, "Your Club reward");
  assert.equal(reward.visible, true);
  const wheel = ui.find(reward.children, "wheel");
  assert.equal(wheel.maximum, 168);
  wheel.onChange(125);
  assert.equal(ui.sheet().footer.props.label, "Use 125 points");
  assert.match(JSON.stringify(ui.sheet().children), /KSh 500/);
  assert.equal(ui.calls.length, 0);
  ui.sheet().onClose();
  assert.equal(ui.sheet().visible, false);
  assert.equal(ui.calls.length, 0);
  const second = club();
  second.sheet().footer.props.onPress();
  second.find(second.sheet().children, "wheel").onChange(122);
  second.sheet().footer.props.onPress();
  assert.equal(second.calls.length, 1);
  assert.equal(second.calls[0].points, 122);
});
test("an exact minimum balance has a confirmation instead of a wheel with no choices", () => {
  const ui = club({ points: 100 });
  ui.sheet().footer.props.onPress();
  assert.equal(ui.find(ui.sheet().children, "wheel"), undefined);
  assert.equal(ui.sheet().footer.props.label, "Use 100 points");
  assert.equal(ui.calls.length, 0);
});
test("Club guide explains the threshold or refund hold without offering an unusable action", () => {
  const short = club({ points: 83 }).sheet();
  assert.equal(short.footer, null);
  assert.match(JSON.stringify(short.children), /17 more/);
  const paused = club({ review_required: true }).sheet();
  assert.equal(paused.footer, null);
  assert.match(JSON.stringify(paused.children), /review a refund/);
});
