const path = require("node:path");
require("./windows-fs.cjs");
// SDK 58 includes the launch flags in Metro's terminal QR and open links.
// Keep the developer menu accessible by shaking the device.
if (process.argv.includes("start")) process.env.EXPO_NO_DEV_MENU ??= "1";
// Install before the CLI creates its tunnel. Private Expo hooks are feature-tested;
// the stream-based supervisor below remains a fallback for unsupported CLI versions.
let tunnelRecoveryInstalled = false;
const args = process.argv ?? [];
const usesNgrok = args.some(
  (arg, index) =>
    arg === "--tunnel=ngrok" ||
    (arg === "--tunnel" && args[index + 1] === "ngrok"),
);
if (
  usesNgrok &&
  process.env.CAKECITY_TUNNEL_SUPERVISOR === "1" &&
  process.send
) {
  try {
    const cliRoot = path.join(
      path.dirname(require.resolve("expo/package.json")),
      "node_modules/@expo/cli",
    );
    const { AsyncNgrok } = require(
      path.join(cliRoot, "build/src/start/server/AsyncNgrok.js"),
    );
    tunnelRecoveryInstalled =
      require("./tunnel-recovery.cjs").installTunnelRecovery(AsyncNgrok, {
        report: (message) => process.connected && process.send(message),
      });
  } catch {
    /* Version fallback: recover through the owning launcher. */
  }
}
// Expo 58 defaults to AsyncWsTunnel. Installing the ngrok hook on that path
// falsely disables the fallback even though it cannot recover the WS tunnel.
// Keep the CLI's own WS retries; notify the launcher only when it reports the
// tunnel closed, leaving normal bundle and UI errors untouched.
if (
  !tunnelRecoveryInstalled &&
  process.env.CAKECITY_TUNNEL_SUPERVISOR === "1" &&
  process.send
) {
  let reported = false;
  for (const stream of [process.stdout, process.stderr]) {
    const write = stream.write.bind(stream);
    let recent = "";
    stream.write = function (chunk, ...args) {
      const result = write(chunk, ...args);
      recent = (recent + String(chunk)).slice(-4096);
      if (!reported && recent.includes("Tunnel connection has been closed")) {
        reported = true;
        if (process.connected)
          process.send({ type: "cakecity:tunnel-disconnected" });
      }
      return result;
    };
  }
}
if (process.platform === "win32") {
  const preload = path.join(__dirname, "windows-fs.cjs").replace(/\\/g, "/");
  process.env.NODE_OPTIONS = (
    (process.env.NODE_OPTIONS || "") +
    " --require=" +
    JSON.stringify(preload)
  ).trim();
}
require(
  path.join(path.dirname(require.resolve("expo/package.json")), "bin/cli"),
);
