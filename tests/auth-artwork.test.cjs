const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

test("welcome images and icons start during restore, before any shop request", () => {
  const started = [];
  const modules = {
    react: { useEffect: (effect) => effect() },
    "@expo/vector-icons/Ionicons": {
      __esModule: true,
      default: { loadFont: async () => started.push("font") },
    },
    "@tanstack/react-query": {
      useQueryClient: () => ({ prefetchQuery: () => started.push("network") }),
    },
    "@/auth/AuthProvider": {
      useAuth: () => ({ restoring: true, customer: null }),
    },
    "../account/PixelSimba": { sprites: "pixel" },
    "../account/PinkSimba": { welcomePortraits: ["simba"] },
    "./SignatureBackdrop": {
      photos: { login: ["login"], register: ["register"] },
    },
    "./authArtwork": {
      watchArtMemory: () => () => {},
      preloadAuthArt: (sources) => started.push(...sources),
    },
    "../../../assets/cake-city-logo.png": "logo",
  };
  const context = { exports: {}, require: (id) => modules[id] };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/auth/PreloadWelcome.tsx", "utf8"),
      {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
        },
      },
    ).outputText,
    context,
  );
  context.exports.PreloadWelcome();
  assert.deepEqual(started, [
    "font",
    "logo",
    "pixel",
    "simba",
    "login",
    "register",
  ]);
});

function prepare(loadAsync) {
  const ctx = {
    exports: {},
    require: (name) => (name === "expo-image" ? { Image: { loadAsync } } : {}),
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/auth/authArtwork.ts", "utf8"),
      {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
        },
      },
    ).outputText,
    ctx,
  );
  return ctx.exports;
}
test("sign in artwork is decoded once, reuses image references and retains asset fallbacks", async () => {
  let calls = 0;
  const cache = prepare(async (id, options) => {
    calls++;
    if (id === 3) throw Error("unsupported");
    return { id, width: options?.maxWidth };
  });
  const sprite = { uri: "data:image/svg+xml,example" };
  const sources = [1, 2, 3, sprite];
  const start = cache.preloadAuthArt(sources);
  assert.equal(start, cache.preloadAuthArt(sources));
  await start;
  assert.equal(calls, 4);
  assert.equal(cache.authArtwork(1).width, 448);
  assert.equal(cache.authArtwork(sprite).id, sprite);
  assert.equal(cache.authArtwork(3), 3);
  await cache.preloadAuthArt(sources);
  assert.equal(calls, 5);
  cache.clearAuthArt();
  assert.equal(cache.authArtwork(sprite), sprite);
});
test("memory pressure or sign in during preload prevents a late cache refill", async () => {
  let finish;
  const cache = prepare(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const task = cache.preloadAuthArt([1]);
  cache.clearAuthArt();
  finish({ id: 1 });
  await task;
  assert.equal(cache.authArtwork(1), 1);
});

test("late artwork becomes available in one batch and repeated tiles decode once", async () => {
  const calls = [];
  const cache = prepare(async (id) => {
    calls.push(id);
    return { id };
  });
  let changes = 0;
  const unsubscribe = cache.onArtworkReady(() => changes++);
  await cache.preloadAuthArt([1, 2, 1, 1, 2]);
  assert.deepEqual(calls, [1, 2]);
  assert.equal(changes, 1);
  unsubscribe();
  cache.clearAuthArt();
  assert.equal(changes, 1);
});
