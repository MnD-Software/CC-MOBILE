const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function cli(supervised = true, provider = "expo", recoveryAvailable = false) {
  const output = [],
    messages = [];
  const stdout = {
    write: (...args) => {
      output.push(args);
      return true;
    },
  };
  const stderr = {
    write: (...args) => {
      output.push(args);
      return false;
    },
  };
  const process = {
    env: supervised ? { CAKECITY_TUNNEL_SUPERVISOR: "1" } : {},
    argv: ["node", "expo.cjs", "start", "--go", `--tunnel=${provider}`],
    platform: "linux",
    stdout,
    stderr,
    connected: true,
    send: (message) => messages.push(message),
  };
  let installed = 0;
  const fakeRequire = (name) => {
    if (name === "node:path") return path;
    if (name.endsWith("AsyncNgrok.js") && recoveryAvailable)
      return { AsyncNgrok: class {} };
    if (name === "./tunnel-recovery.cjs" && recoveryAvailable)
      return {
        installTunnelRecovery() {
          installed++;
          return true;
        },
      };
    return undefined;
  };
  fakeRequire.resolve = () => "/expo/package.json";
  vm.runInNewContext(fs.readFileSync("scripts/expo.cjs", "utf8"), {
    require: fakeRequire,
    process,
    __dirname: path.resolve("scripts"),
  });
  return {
    process,
    output,
    messages,
    get installed() {
      return installed;
    },
  };
}

test("supervised CLI forwards split tunnel errors unchanged and signals recovery once", () => {
  const s = cli();
  assert.equal(s.process.stderr.write("Tunnel connection has "), false);
  assert.equal(s.messages.length, 0);
  s.process.stderr.write("been closed. Restart the dev server.\n");
  s.process.stdout.write("Tunnel connection has been closed\n");
  assert.equal(s.messages.length, 1);
  assert.equal(s.messages[0].type, "cakecity:tunnel-disconnected");
  assert.equal(s.output[0][0], "Tunnel connection has ");
  assert.equal(s.output[1][0], "been closed. Restart the dev server.\n");
});

test("ordinary bundle errors and unsupervised Expo do not trigger tunnel recovery", () => {
  const s = cli();
  s.process.stderr.write("Unable to resolve module\n");
  assert.equal(s.messages.length, 0);
  const live = cli(false);
  live.process.stderr.write("Tunnel connection has been closed\n");
  assert.equal(live.messages.length, 0);
});

test("the default Expo WS tunnel retains recovery even when ngrok hooks are available", () => {
  const s = cli(true, "expo", true);
  s.process.stderr.write("Tunnel connection has been closed\n");
  assert.equal(s.installed, 0);
  assert.equal(s.messages.length, 1);
});

test("explicit ngrok uses in-process recovery without a second supervisor signal", () => {
  const s = cli(true, "ngrok", true);
  s.process.stderr.write("Tunnel connection has been closed\n");
  assert.equal(s.installed, 1);
  assert.equal(s.messages.length, 0);
});
