require("./register.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

test("studio undo and redo restore the design and never cross drafts", () => {
  let memory,
    design = "pink";
  const history = require("./helpers/studio-history.cjs")({
    useEffect: (fn) => fn(),
    useState: (init) => [
      (memory ??= init()),
      (value) => {
        memory = value;
      },
    ],
  });
  function render(draft = "one") {
    return history(draft, design, (value) => {
      design = value;
    });
  }
  render();
  design = "lemon";
  render();
  render().undo();
  assert.equal(design, "pink");
  render().redo();
  assert.equal(design, "lemon");
  render("another");
  assert.equal(render("another").undo, undefined);
});

test("a saved shopping plan survives relaunch but sign-out never leaks it to another account", async () => {
  const storage = new Map();
  const moduleExports = {};
  const { useCakePlan } = require("../src/features/commerce/cake-plan.ts");
  const js = ts.transpileModule(
    fs.readFileSync("src/features/commerce/saved-plan.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  vm.runInNewContext(js, {
    exports: moduleExports,
    require: (name) => {
      if (name.includes("async-storage"))
        return {
          __esModule: true,
          default: {
            getItem: async (id) => storage.get(id),
            setItem: async (id, data) => storage.set(id, data),
            removeItem: async (id) => storage.delete(id),
          },
        };
      if (name === "zod") return require("zod");
      return require("../src/features/commerce/" + name + ".ts");
    },
  });
  const { restorePlan } = moduleExports;
  const future = new Date(Date.now() + 48 * 3600000).toISOString();
  await restorePlan("alice");
  useCakePlan.setState({
    plan: {
      time: future,
      slot: "",
      guests: 15,
      occasion: "Birthday",
      mode: "pickup",
      branchId: "branch-1",
      budgetKes: 4300,
    },
  });
  await restorePlan();
  await restorePlan("bob");
  assert.equal(useCakePlan.getState().plan, undefined);
  await restorePlan("alice");
  assert.equal(useCakePlan.getState().plan.branchId, "branch-1");
  useCakePlan.setState({ plan: undefined });
  await restorePlan();
  await restorePlan("alice");
  assert.equal(useCakePlan.getState().plan, undefined);
});
