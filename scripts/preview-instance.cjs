const fs = require("node:fs");
const path = require("node:path");

// Per-port launcher ownership. A second terminal never starts another Metro.
function claimPreview(directory, port) {
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, `expo-go-${port}.lock`);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(file, "wx");
      fs.writeFileSync(fd, String(process.pid));
      fs.closeSync(fd);
      return {
        acquired: true,
        release() {
          try {
            if (fs.readFileSync(file, "utf8") === String(process.pid))
              fs.unlinkSync(file);
          } catch {}
        },
      };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      let owner;
      try {
        owner = Number(fs.readFileSync(file, "utf8"));
      } catch {
        continue;
      }
      // An incomplete file may belong to a launcher still writing its PID.
      if (!Number.isSafeInteger(owner) || owner < 1)
        return { acquired: false, release() {} };
      try {
        process.kill(owner, 0);
        return { acquired: false, release() {} };
      } catch (probe) {
        if (probe.code !== "ESRCH") return { acquired: false, release() {} };
      }
      try {
        fs.unlinkSync(file);
      } catch (remove) {
        if (remove.code !== "ENOENT") throw remove;
      }
    }
  }
  return { acquired: false, release() {} };
}

async function existingPreview(port) {
  let status;
  try {
    status = await fetch(`http://127.0.0.1:${port}/status`, {
      signal: AbortSignal.timeout(4000),
    });
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return null;
    throw new Error(
      `Port ${port} is occupied or still starting. Keep one Expo terminal open; no second preview was started.`,
    );
  }
  if (!status.ok || (await status.text()) !== "packager-status:running")
    throw new Error(
      `Port ${port} is in use by another service. No preview was started.`,
    );
  let response, client;
  try {
    response = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { "expo-platform": "ios", accept: "application/expo+json" },
      signal: AbortSignal.timeout(8000),
    });
    client = (await response.json()).extra?.expoClient;
  } catch {
    throw new Error(
      `The CakeCity preview on port ${port} is not responding yet. Keep one Expo terminal open; no second server was started.`,
    );
  }
  if (
    !response.ok ||
    client?.slug !== "cakecitymobiledev" ||
    !/^[a-zA-Z0-9._:-]+$/.test(client?.hostUri || "")
  )
    throw new Error(
      `Port ${port} belongs to another project or is not ready. No second preview was started.`,
    );
  return "exp://" + client.hostUri + "?__expo_disable_fab=1&__expo_disable_auto_launch=1";
}
module.exports = { claimPreview, existingPreview };
