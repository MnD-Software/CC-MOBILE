const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function harness(fixture) {
  const elements = new Map();
  const listeners = [];
  const element = (id) => {
    if (!elements.has(id))
      elements.set(id, {
        hidden: false,
        innerHTML: "",
        textContent: "",
        close() {},
        reset() {},
        replaceChildren() {},
        contains() {
          return false;
        },
      });
    return elements.get(id);
  };
  const ctx = vm.createContext({
    fixture,
    URLSearchParams,
    Intl,
    Date,
    setInterval() {},
    setTimeout() {},
    document: {
      getElementById: element,
      querySelector: element,
      querySelectorAll: () => [],
      addEventListener(type, callback) {
        listeners.push({ type, callback });
      },
    },
  });
  for (const path of [
    "backend/app/dashboard/dashboard.js",
    "backend/app/dashboard/workspace.js",
  ])
    vm.runInContext(fs.readFileSync(path, "utf8"), ctx);
  vm.runInContext(
    'session = { customer: { first_name: "<script>alert(1)</script>", role: fixture.role } }; request = async () => fixture;',
    ctx,
  );
  return { ctx, element, listeners };
}
function overview(role) {
  return {
    role,
    department: "Kitchen & production",
    generated_at: "2026-11-12T10:00:00Z",
    modules: [
      { id: "overview", label: "Overview" },
      { id: "kitchen", label: "Kitchen & production" },
    ],
    kpis: [
      {
        label: "In the kitchen",
        value: 2,
        hint: "Current workload",
        format: "number",
        change_percent: null,
      },
    ],
    workload: [{ key: "preparing", label: "In the kitchen", count: 2 }],
    sales: null,
    alerts: [],
    activity: [],
  };
}
test("web department overview uses shared metrics, escapes names and omits unauthorized commerce navigation", async () => {
  const { ctx, element } = harness(overview("production"));
  const html = await vm.runInContext("workspaceOverview()", ctx);
  assert.match(html, /In the kitchen/);
  assert.match(html, /&lt;script&gt;alert/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /data-nav="(?:products|sales|payments|team)"/);
  assert.match(element("nav").innerHTML, /data-nav="kitchen"/);
  await vm.runInContext('show("products")', ctx);
  assert.match(element("notice").textContent, /outside your workspace/);
});
test("staff benefits share the dashboard balance and the team editor escapes account metadata", async () => {
  const fixture = overview("admin");
  fixture.staff_benefit = {
    eligible: true,
    year: 2026,
    annual_allowance: 5,
    remaining_25: 2,
    initial_percent: 25,
    ongoing_percent: 10,
    source: "role",
  };
  fixture.modules.push({ id: "team", label: "Team" });
  const { ctx } = harness(fixture);
  const html = await vm.runInContext("workspaceOverview()", ctx);
  assert.match(html, /2 of 5 cakes left at 25% off/);
  assert.match(html, /1 Jan 2027/);
  vm.runInContext(
    'request=async()=>[{id:"abc",plants:[],role:"staff",name:"<b>Team</b>",staff_benefit:fixture.staff_benefit}]',
    ctx,
  );
  const directory = await vm.runInContext("views.team()", ctx);
  assert.match(directory, /2 of 5 cakes left at 25% off/);
  assert.match(directory, /data-edit-benefit/);
  assert.doesNotMatch(directory, /<b>Team<\/b>/);
});

test("web sales graph preserves zero days, ledger values and escaped product names", async () => {
  const fixture = overview("admin");
  fixture.sales = {
    definition: "Verified app ledger only.",
    trend: [
      { date: "2026-11-11", net_minor: 0, orders: 0 },
      { date: "2026-11-12", net_minor: 250000, orders: 1 },
    ],
    top_products: [
      { name: '<img onerror="alert(1)">', quantity: 1, subtotal_minor: 250000 },
    ],
  };
  const { ctx } = harness(fixture);
  const html = await vm.runInContext("workspaceOverview()", ctx);
  assert.match(html, /2026-11-11/);
  assert.match(html, /2,500/);
  assert.match(html, /View daily figures/);
  assert.match(html, /&lt;img onerror=/);
  assert.doesNotMatch(html, /<img onerror=/);
});

test("web data view uses accessible segmented controls and refreshes the overview", async () => {
  const { ctx, listeners } = harness(overview("admin"));
  const html = await vm.runInContext("workspaceOverview()", ctx);
  assert.match(html, /data-workspace-mode="live" aria-pressed="true"/);
  assert.doesNotMatch(html, /id="workspace-mode"/);
  vm.runInContext("show = async (tab) => {fixture.lastTab = tab}", ctx);
  for (const listener of listeners.filter((l) => l.type === "click")) {
    await listener.callback({
      target: {
        closest: (selector) =>
          selector === "[data-workspace-mode]"
            ? { dataset: { workspaceMode: "simulation" } }
            : null,
      },
    });
  }
  assert.equal(vm.runInContext("workspaceMode", ctx), "simulation");
  assert.equal(vm.runInContext("fixture.lastTab", ctx), "overview");
});

test("workflow counts reflect authorized queue data and escape order content", async () => {
  const { ctx } = harness(overview("admin"));
  vm.runInContext(
    'request = async () => [{reference: "APP-1", status: "ready", fulfilment: "pickup", created_at: "2026-11-13T06:00:00Z", items: [{quantity: 1, name: "<script>cake</script>"}]}]',
    ctx,
  );
  const html = await vm.runInContext('workflowBoard("kitchen")', ctx);
  assert.match(html, /queue-pulse/);
  assert.match(html, /<strong>1<\/strong><span>Kitchen complete/);
  assert.match(html, /&lt;script&gt;cake/);
  assert.doesNotMatch(html, /<script>cake/);
});

test("dashboard dates use natural labels and completed dispatch keeps customer quality distinct", async () => {
  const { ctx } = harness(overview("admin"));
  const overviewHtml = await vm.runInContext("workspaceOverview()", ctx);
  assert.doesNotMatch(overviewHtml, /Kenyan|Africa\/Nairobi| EAT/);
  vm.runInContext(
    'request = async (path) => path === "/v1/logistics/tasks" ? [{id:"trip",reference:"APP-1",status:"delivered",items:[{quantity:1}],feedback:{rating:2,timing:"late",condition:"damaged",comment:"<script>report</script>"}}] : []',
    ctx,
  );
  const html = await vm.runInContext('workflowBoard("dispatch")', ctx);
  assert.match(html, /data-state="delivered"/);
  assert.match(html, /Arrived late/);
  assert.match(html, /Damage reported/);
  assert.match(html, /2 \/ 5 stars/);
  assert.match(html, /&lt;script&gt;report/);
  assert.doesNotMatch(
    html,
    /Arrived on time|Received in good condition|Report delivery issue/,
  );
});
