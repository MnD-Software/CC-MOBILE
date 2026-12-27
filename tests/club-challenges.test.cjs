const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function challenges(reviewCheckout) {
  const source = fs.readFileSync(
    "src/features/account/ClubChallenges.tsx",
    "utf8",
  );
  const code = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const state = [],
    requests = [];
  let cursor,
    retry = 0;
  const dates = { isPaused: true, refetch: () => retry++ };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    react: {
      useState: (initial) => {
        const i = cursor++;
        return [
          state[i] ?? initial,
          (v) =>
            (state[i] = typeof v === "function" ? v(state[i] ?? initial) : v),
        ];
      },
    },
    "react-native": { View: "View", Pressable: "Pressable" },
    "expo-router": { router: {} },
    "@expo/vector-icons/Ionicons": { default: "icon" },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/components/ui/Button": { Button: "Button" },
    "@/components/ui/BottomSheet": { BottomSheet: "Sheet" },
    "@/components/ui/Typography": { Text: "Text" },
    "@/config/env": { env: { reviewCheckout } },
    "../experience/ReviewFeatures": { ClubHighlights: "Highlights" },
    "./ClubMembership": { Celebrations: "Calendar" },
    "./club-api": { clubApi: {} },
    "@tanstack/react-query": {
      useQuery: (q) => {
        if (q.enabled) requests.push(q.queryKey.join("/"));
        return q.queryKey[0] === "club"
          ? { data: { tier: "Gold", points: 42 } }
          : dates;
      },
    },
  };
  const ctx = { exports: {}, require: (name) => modules[name] };
  vm.runInNewContext(code, ctx);
  function render() {
    cursor = 0;
    const nodes = [];
    const visit = (node) => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (node?.props) {
        nodes.push(node);
        visit(node.props.children);
      }
    };
    visit(ctx.exports.ClubChallenges({ owner: "member1" }));
    return nodes;
  }
  const tap = (label) =>
    render()
      .find(
        (n) => n.props.label === label || n.props.accessibilityLabel === label,
      )
      .props.onPress();
  return { render, tap, dates, requests, retries: () => retry };
}
for (const review of [false, true]) {
  test(
    (review ? "Isolated" : "Live") +
      " Club challenges stay usable when one request is paused",
    () => {
      const app = challenges(review);
      app.tap("Club challenges");
      assert.equal(app.requests.length, 0);
      const sheet = () => app.render().find((n) => n.type === "Sheet").props;
      assert.equal(sheet().visible, true);
      assert.equal(sheet().title, "Club challenges");
      if (!review) {
        const goals = () =>
          app
            .render()
            .filter((n) => n.props.accessibilityState?.selected !== undefined);
        assert.equal(goals().length, 3);
        goals()[2].props.onPress();
        assert.equal(goals()[2].props.accessibilityState.selected, true);
        assert.ok(app.render().some((n) => n.props.label === "Manage dates"));
      }
      app.tap("Retry celebration dates");
      assert.equal(app.retries(), 1);
      assert.equal(
        app.render().some((n) => n.type === "Highlights"),
        review,
      );
      assert.equal(app.requests.includes("club/member1/"), !review);
      app.tap("My celebrations");
      assert.ok(app.render().some((n) => n.type === "Calendar"));
      assert.equal(sheet().title, "My celebrations");
      assert.equal(app.render().filter((n) => n.type === "Sheet").length, 1);
      app.tap("Back to challenges");
      app.dates.isPaused = false;
      app.dates.data = [
        { occasion: "birthday" },
        { occasion: "birthday" },
        { occasion: "other" },
      ];
      assert.equal(
        app.render().filter((n) => n.props.children === "Saved").length,
        1,
      );
      app.dates.data.push({ occasion: "anniversary" });
      assert.equal(
        app.render().filter((n) => n.props.children === "Saved").length,
        2,
      );
      sheet().onClose();
      sheet().onClosed();
      assert.equal(sheet().visible, false);
    },
  );
}
