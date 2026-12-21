// Local rider sign-in review. Never logs credentials or forwards trip mutations.
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { spawn } = require("node:child_process");
const UPSTREAM = "https://test.cakecity.co.ke/cake/api/rider/v1";
const WEB_PORT = 8090;
const PROXY_PORT = 8091;
const allowedOrigins = new Set([
  `http://localhost:${WEB_PORT}`,
  `http://127.0.0.1:${WEB_PORT}`,
]);

function allowed(method, pathname) {
  return (
    (method === "GET" &&
      /^\/(?:me|earnings|trips(?:\/\d+)?)$/.test(pathname)) ||
    (method === "POST" && ["/login", "/logout"].includes(pathname))
  );
}
function createProxy() {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (!allowedOrigins.has(origin)) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Access-Control-Allow-Headers", "content-type,authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }
    let parsed;
    try {
      parsed = new URL(req.url, "http://localhost");
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (
      !req.url.startsWith("/") ||
      req.url.startsWith("//") ||
      !allowed(req.method, parsed.pathname)
    ) {
      res.writeHead(403, { "Content-Type": "application/json" }).end(
        JSON.stringify({
          ok: false,
          error: "Local review allows rider sign-in and viewing only.",
        }),
      );
      return;
    }
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk.toString("utf8");
        if (Buffer.byteLength(body) > 16384) {
          res.writeHead(413).end();
          return;
        }
      }
      const response = await fetch(UPSTREAM + parsed.pathname + parsed.search, {
        method: req.method,
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        headers: {
          "Content-Type": "application/json",
          ...(req.headers.authorization
            ? { Authorization: req.headers.authorization }
            : {}),
        },
        ...(req.method === "POST" ? { body: body || "{}" } : {}),
      });
      res.writeHead(response.status, {
        "Content-Type":
          response.headers.get("content-type") || "application/json",
      });
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(502, { "Content-Type": "application/json" }).end(
        JSON.stringify({
          ok: false,
          error: "Odoo could not be reached. Please retry.",
        }),
      );
    }
  });
}

async function main() {
  const proxy = createProxy();
  await new Promise((resolve, reject) => {
    proxy.once("error", reject);
    proxy.listen(PROXY_PORT, "127.0.0.1", resolve);
  });
  const output = path.join(__dirname, "../artifacts/rider-preview");
  fs.mkdirSync(output, { recursive: true });
  const url = `http://localhost:${WEB_PORT}/sign-in`;
  fs.writeFileSync(path.join(output, "URL.txt"), url + "\n");
  const env = {
    ...process.env,
    EXPO_PUBLIC_ODOO_RIDER_API_URL: UPSTREAM,
    EXPO_PUBLIC_ODOO_RIDER_DATABASE: "",
    EXPO_PUBLIC_ODOO_RIDER_READ_ONLY: "1",
    EXPO_PUBLIC_ODOO_RIDER_PREVIEW_PROXY: `http://127.0.0.1:${PROXY_PORT}`,
    EXPO_PUBLIC_LOCAL_REVIEW: "",
    EXPO_PUBLIC_REVIEW_TUNNEL: "",
    EXPO_PUBLIC_PURCHASE_TEST_URL: "",
    CI: "1",
  };
  const child = spawn(
    process.execPath,
    [
      path.join(__dirname, "expo.cjs"),
      "start",
      "--go",
      "--web",
      "--port",
      String(WEB_PORT),
      "--max-workers",
      "2",
      ...process.argv.slice(2),
    ],
    {
      cwd: path.join(__dirname, ".."),
      env,
      stdio: "inherit",
      windowsHide: true,
    },
  );
  let polling = false;
  const lanAddress =
    Object.entries(os.networkInterfaces())
      .filter(([name]) => !/vethernet|virtual|docker|wsl/i.test(name))
      .flatMap(([, rows]) => rows || [])
      .find((row) => row.family === "IPv4" && !row.internal)?.address ||
    "127.0.0.1";
  const savePhoneLink = setInterval(async () => {
    if (polling) return;
    polling = true;
    try {
      const response = await fetch(`http://${lanAddress}:${WEB_PORT}/`, {
        headers: {
          "expo-platform": "android",
          Accept: "application/expo+json",
        },
        signal: AbortSignal.timeout(6000),
      });
      const host = (await response.json()).extra?.expoClient?.hostUri;
      if (
        typeof host === "string" &&
        /^[a-zA-Z0-9._:-]+$/.test(host) &&
        !/^(?:127\.|localhost|\[?::1)/.test(host)
      ) {
        const link = "exp://" + host + "/--/sign-in?__expo_disable_fab=1&__expo_disable_auto_launch=1";
        fs.writeFileSync(path.join(output, "EXPO-GO-URL.txt"), link + "\n");
        console.log("Phone rider preview: " + link);
        clearInterval(savePhoneLink);
      }
    } catch {
      /* Wait for the manifest without logging request data. */
    } finally {
      polling = false;
    }
  }, 4000);
  console.log(
    `Rider review: ${url}\nUses live Odoo for login and reads only. Enter rider details in the screen; do not paste them into logs.\nCtrl+C stops this preview.`,
  );
  child.on("error", () => {
    clearInterval(savePhoneLink);
    proxy.close();
    process.exitCode = 1;
  });
  child.on("exit", (code) => {
    clearInterval(savePhoneLink);
    proxy.close();
    process.exitCode = code ?? 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => {
      clearInterval(savePhoneLink);
      child.kill();
      proxy.close();
    });
}
module.exports = { allowed, createProxy };
if (require.main === module)
  main().catch((error) => {
    console.error(
      "Rider preview could not start:",
      error.code || "startup_error",
    );
    process.exitCode = 1;
  });
