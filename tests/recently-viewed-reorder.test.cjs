const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");

function rail() {
  let cursor = 0,
    customer = { id: "buyer" },
    query,
    finish;
  const states = [],
    refs = [],
    effects = [],
    dependencies = [],
    calls = [],
    added = [],
    routes = [];
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: {
      useState(initial) {
        const i = cursor++;
        if (!(i in states)) states[i] = initial;
        return [states[i], (v) => (states[i] = v)];
      },
      useRef(initial) {
        const i = cursor++;
        return refs[i] ?? (refs[i] = { current: initial });
      },
      useEffect(callback, next) {
        const i = cursor++;
        if (
          !dependencies[i] ||
          next.some((value, index) => value !== dependencies[i][index])
        ) {
          effects[i]?.();
          dependencies[i] = next;
          effects[i] = callback();
        }
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { FlatList: "FlatList" },
    "@tanstack/react-query": {
      useQuery(options) {
        query = options;
        return {
          data: { purchases: [{ product_id: 12, reference: "APP-OWNED" }] },
        };
      },
    },
    "expo-router": { router: { push: (path) => routes.push(path) } },
    zod: require("zod"),
    "@/auth/AuthProvider": { useAuth: () => ({ customer }) },
    "@/api/client": { api: {} },
    "@/design/useScreenActive": { useScreenActive: () => true },
    "@/design/haptics": { performHaptic() {} },
    "@/components/ui/Commerce": {
      ProductTile: "ProductTile",
      useToast: () => () => {},
    },
    "@/features/experience/ExperienceScreen": {
      repeatOrder: (...args) => {
        calls.push(args);
        return new Promise((resolve) => (finish = resolve));
      },
    },
    "./store": {
      useBag: {
        getState: () => ({
          addBundle: (lines) => {
            added.push(lines);
            return true;
          },
        }),
      },
    },
  };
  const context = {
    exports: {},
    require: (name) => {
      assert.ok(name in modules, name);
      return modules[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/commerce/RecentlyViewedCakes.tsx", "utf8"),
      {
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    context,
  );
  function render() {
    cursor = 0;
    return context.exports.RecentlyViewedCakes({
      products: [{ id: 12 }, { id: 20 }],
      width: 170,
    });
  }
  return {
    render,
    query: () => query,
    calls,
    added,
    routes,
    finish: (lines) => finish(lines),
    switchOwner: (value) => (customer = value),
  };
}

test("recent cakes offer Reorder only for a purchased cake and scope the batch lookup to its owner", () => {
  const r = rail(),
    tree = r.render();
  const recent = tree.props.renderItem({ item: { id: 12 } });
  assert.equal(recent.props.layout, "recent");
  assert.ok(recent.props.width < 170);
  assert.equal(tree.props.snapToInterval, recent.props.width + 13);
  assert.equal(
    typeof tree.props.renderItem({ item: { id: 12 } }).props.onReorder,
    "function",
  );
  assert.equal(
    tree.props.renderItem({ item: { id: 20 } }).props.onReorder,
    undefined,
  );
  assert.equal(r.query().queryKey[1], "buyer");
  assert.equal(r.query().enabled, true);
  r.switchOwner(undefined);
  r.render();
  assert.equal(r.query().enabled, false);
});

test("recent-cake reorder passes the chosen product only and ignores duplicate taps", async () => {
  const r = rail(),
    tile = r.render().props.renderItem({ item: { id: 12 } });
  tile.props.onReorder();
  tile.props.onReorder();
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0][0], "APP-OWNED");
  assert.equal(r.calls[0][1], 12);
  const busy = r.render().props.renderItem({ item: { id: 12 } });
  assert.equal(busy.props.reordering, true);
  assert.equal(busy.props.reorderDisabled, true);
  r.finish([{ product_id: 12, selection: { size: "1kg" } }]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(r.added.length, 1);
  assert.deepEqual(r.routes, ["/cart"]);
  assert.equal(
    r.render().props.renderItem({ item: { id: 12 } }).props.reordering,
    false,
  );
});

test("switching accounts during a recent-cake reorder never adds the old selection to the new bag", async () => {
  const r = rail();
  r.render()
    .props.renderItem({ item: { id: 12 } })
    .props.onReorder();
  r.switchOwner({ id: "other" });
  r.render();
  r.finish([{ product_id: 12 }]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(r.added.length, 0);
  assert.deepEqual(r.routes, []);
});
