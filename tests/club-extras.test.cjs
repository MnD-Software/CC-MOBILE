const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

const code = ts.transpileModule(
  fs.readFileSync("src/features/account/LoyaltyExtras.tsx", "utf8"),
  {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;

function render(results = {}) {
  const options = [];
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: { useState: (v) => [v, () => {}] },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View" },
    "@expo/vector-icons/Ionicons": { default: "Icon" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/features/commerce/contracts": { money: (amount) => `KSh ${amount}` },
    "@/auth/AuthProvider": { useAuth: () => ({ customer: { id: "member" } }) },
    "@/api/client": {
      api: {
        get: async () => {
          throw { status: 404 };
        },
      },
      isApiError: () => true,
    },
    "@tanstack/react-query": {
      useQuery: (opts) => {
        options.push(opts);
        return results[opts.queryKey[2]] ?? { data: null };
      },
    },
    "@/components/ui/Disclosure": { Disclosure: "Disclosure" },
    "@/components/ui/Commerce": { Notice: "Notice" },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/Typography": { Text: "Text" },
  };
  const context = { exports: {}, require: (n) => modules[n] };
  vm.runInNewContext(code, context);
  return { tree: context.exports.LoyaltyExtras(), options };
}
test("Club gracefully handles the earlier API without optional benefit routes", async () => {
  const { tree, options } = render();
  assert.equal(tree, null);
  assert.equal(options.length, 3);
  for (const query of options) {
    assert.equal(query.queryKey[1], "member");
    assert.equal(await query.queryFn({}), null);
  }
});
test("working Club benefits remain usable and only the failed request retries", () => {
  let retries = 0;
  const { tree } = render({
    "/v1/account/staff-benefit": {
      data: { eligible: true, year: 2026, remaining_25: 4 },
    },
    "/v1/club/wallet": {
      isError: true,
      refetch: () => {
        retries++;
      },
    },
    "/v1/club/program": {
      data: {
        stamps: { enabled: true, stamps: 4, target: 10, reward_minor: 50000 },
        bonus_windows: [],
      },
    },
  });
  const children = tree.props.children.flat().filter(Boolean);
  assert.ok(children.some((c) => c.type === "Disclosure"));
  const card = children.find((c) => c.type.name === "StampCard");
  const [heading, stamps, detail] = card.type(card.props).props.children;
  assert.equal(heading.props.children[1].props.children.join(""), "4 of 10");
  assert.equal(stamps.props.children.length, 10);
  assert.match(detail.props.children.join(""), /6 more stamps for KSh 500/);
  children
    .find((c) => c.props.label === "Retry unavailable benefits")
    .props.onPress();
  assert.equal(retries, 1);
});
