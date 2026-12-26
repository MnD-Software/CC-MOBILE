const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

async function session(
  existing = false,
  failBackend = false,
  rewardsStatus = 401,
) {
  const launches = [],
    killed = [],
    signals = {},
    files = [];
  let checks = 0;
  const fakeRequire = (name) => {
    if (name === "node:path") return path;
    if (name === "node:fs")
      return { writeFileSync: (...args) => files.push(args) };
    if (name === "qr") return { toQR: () => [true] };
    // Port ownership has its own tests (preview-instance.test.cjs); here the
    // launcher always owns a free port with no preview already running.
    if (name === "./preview-instance.cjs")
      return {
        claimPreview: () => ({ acquired: true, release() {} }),
        existingPreview: async () => null,
      };
    if (name === "node:child_process")
      return {
        spawn: (command, args, options) => {
          const handlers = {};
          const child = {
            pid: 100 + launches.length,
            exitCode: null,
            emit: (name, ...args) => {
              if (name === "exit") child.exitCode = args[0];
              handlers[name]?.(...args);
            },
            on: (name, callback) => {
              handlers[name] = callback;
            },
          };
          launches.push({ command, args: Array.from(args), options, child });
          if (failBackend && args.includes("--api-only"))
            setImmediate(() => handlers.error(new Error("Port occupied")));
          return child;
        },
        spawnSync: (command, args) =>
          killed.push({ command, args: Array.from(args) }),
      };
    throw new Error(name);
  };
  fakeRequire.resolve = (name) =>
    name === "expo/package.json"
      ? path.resolve("node_modules/expo/package.json")
      : "qr";
  const state = {
    env: {},
    execPath: process.execPath,
    platform: "win32",
    argv: ["node", "start-go-review.cjs"],
    on: (name, callback) => {
      signals[name] = callback;
    },
    // The launcher releases its port ownership on exit.
    once: () => {},
  };
  vm.runInNewContext(fs.readFileSync("scripts/start-go-review.cjs", "utf8"), {
    __dirname: path.resolve("scripts"),
    require: fakeRequire,
    process: state,
    console: { log() {}, error() {} },
    AbortSignal,
    clearTimeout,
    setTimeout: (callback) => setTimeout(callback, 1),
    fetch: async (url) =>
      /\/v1\/preview\/(club|gift-cards)$/.test(url)
        ? { status: rewardsStatus }
        : url.includes("local-preview/status")
          ? {
              ok: true,
              json: async () => ({
                local_preview: !failBackend && (existing || ++checks > 1),
                live_integrations: false,
              }),
            }
          : {
              ok: true,
              json: async () => ({
                extra: { expoClient: { hostUri: "review_user.exp.direct" } },
              }),
            },
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  return { launches, killed, signals, files, state };
}
test("one command starts the isolated API before Metro and saves the current QR", async () => {
  const s = await session();
  assert.equal(s.launches.length, 2);
  assert.ok(s.launches[0].args.includes("--api-only"));
  assert.ok(s.launches[1].args.includes("--tunnel"));
  assert.equal(
    s.launches[1].args[s.launches[1].args.indexOf("--tunnel") + 1],
    "ngrok",
  );
  assert.equal(s.launches[1].options.env.EXPO_PUBLIC_REVIEW_TUNNEL, "1");
  assert.ok(s.files.some(([name]) => name.endsWith("EXPO-GO-REVIEW-QR.svg")));
  assert.ok(
    s.files.some(
      ([name, contents]) =>
        name.endsWith("EXPO-GO-REVIEW-URL.txt") &&
        contents ===
          "exp://review_user.exp.direct?__expo_disable_fab=1&__expo_disable_auto_launch=1",
    ),
  );
  s.signals.SIGINT();
  assert.equal(s.killed.length, 2);
  s.signals.SIGINT();
  assert.equal(s.killed.length, 2);
});
test("an outdated rewards API cannot pass the health check or launch Metro", async () => {
  const s = await session(true, false, 404);
  assert.equal(s.state.exitCode, 1);
  assert.equal(s.launches.length, 0);
  assert.equal(s.killed.length, 0);
});
test("reusing an existing isolated API does not stop someone else's backend", async () => {
  const s = await session(true);
  assert.equal(s.launches.length, 1);
  assert.ok(s.launches[0].args.includes("--tunnel"));
  s.signals.SIGTERM();
  assert.equal(s.killed.length, 1);
});
test("backend startup failure prevents an orphaned Metro session", async () => {
  const s = await session(false, true);
  assert.equal(s.launches.length, 1);
  assert.equal(s.state.exitCode, 1);
});
test("unexpected tunnel exits recover without restarting or killing the API", async () => {
  const s = await session();
  s.launches[1].child.emit("exit", 1);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(s.launches.length, 3);
  assert.equal(s.killed.length, 0);
  assert.equal(
    s.files.filter(([name]) => name.endsWith("EXPO-GO-REVIEW-QR.svg")).length,
    2,
  );
  s.signals.SIGINT();
  assert.equal(s.killed.length, 2);
});
test("a reported tunnel disconnection terminates stale Metro and recovers", async () => {
  const s = await session(true);
  s.launches[0].child.emit("message", { type: "cakecity:tunnel-disconnected" });
  s.launches[0].child.emit("message", { type: "cakecity:tunnel-disconnected" });
  assert.equal(s.killed.length, 1);
  s.launches[0].child.emit("exit", 1);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(s.launches.length, 2);
  s.signals.SIGINT();
});
test("intentional exits and Ctrl+C cancel recovery", async () => {
  const s = await session(true);
  s.launches[0].child.emit("exit", 0);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(s.launches.length, 1);
  assert.equal(s.state.exitCode, 0);
  const pending = await session(true);
  pending.launches[0].child.emit("exit", 1);
  pending.signals.SIGINT();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(pending.launches.length, 1);
});
test("repeated startup failures stop after five retries", async () => {
  const s = await session(true);
  for (let i = 0; i < 6; i++) {
    s.launches[i].child.emit("exit", 1);
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  assert.equal(s.launches.length, 6);
  assert.equal(s.state.exitCode, 1);
});
