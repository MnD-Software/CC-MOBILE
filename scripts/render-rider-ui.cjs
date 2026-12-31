// Render the actual rider UI primitives with synthetic data; no API calls or credentials.
require("../tests/register.cjs");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { renderHTML } = require("../tests/helpers/rider-ui-render.cjs");
async function main() {
  const output = path.resolve("artifacts/rider-ui");
  fs.mkdirSync(output, { recursive: true });
  const browserPath = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const profile = path.join(os.tmpdir(), "cakecity-rider-design-" + Date.now());
  const browser = spawn(
    browserPath,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=9348",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let target;
  for (let i = 0; i < 40; i++) {
    try {
      target = (
        await (await fetch("http://127.0.0.1:9348/json/list")).json()
      ).find((t) => t.type === "page");
    } catch {}
    if (target) break;
    await pause(300);
  }
  if (!target) {
    browser.kill();
    throw new Error("Local browser did not start");
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) =>
    socket.addEventListener("open", resolve, { once: true }),
  );
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const item = pending.get(message.id);
    if (item) {
      pending.delete(message.id);
      message.error
        ? item.reject(new Error(message.error.message))
        : item.resolve(message.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const key = ++id;
      pending.set(key, { resolve, reject });
      socket.send(JSON.stringify({ id: key, method, params }));
    });
  const results = [];
  try {
    await send("Page.enable");
    for (const screen of ["trips", "detail", "earnings", "empty"]) {
      const html = renderHTML(screen);
      fs.writeFileSync(path.join(output, screen + ".html"), html);
      await send("Page.navigate", { url: "about:blank" });
      await send("Page.setDocumentContent", {
        frameId: (await send("Page.getFrameTree")).frameTree.frame.id,
        html,
      });
      await send("Runtime.evaluate", {
        expression: "document.fonts.ready",
        awaitPromise: true,
      });
      for (const width of [320, 390, 430, 1024]) {
        await send("Emulation.setDeviceMetricsOverride", {
          width,
          height: 1050,
          deviceScaleFactor: 1,
          mobile: false,
        });
        await pause(80);
        const measure = (
          await send("Runtime.evaluate", {
            expression:
              "({width:innerWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('[role=button]')].map(e=>({label:e.getAttribute('aria-label'),width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))})",
            returnByValue: true,
          })
        ).result.value;
        if (measure.scroll > width)
          throw new Error(`${screen} overflows at ${width}`);
        const shot = await send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });
        fs.writeFileSync(
          path.join(output, `${screen}-${width}.png`),
          Buffer.from(shot.data, "base64"),
        );
        results.push({ screen, ...measure });
      }
    }
    const dark = renderHTML("trips", true);
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 1050,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Page.setDocumentContent", {
      frameId: (await send("Page.getFrameTree")).frameTree.frame.id,
      html: dark,
    });
    await send("Runtime.evaluate", {
      expression: "document.fonts.ready",
      awaitPromise: true,
    });
    fs.writeFileSync(
      path.join(output, "trips-dark-390.png"),
      Buffer.from(
        (await send("Page.captureScreenshot", { format: "png" })).data,
        "base64",
      ),
    );
    fs.writeFileSync(
      path.join(output, "verification.json"),
      JSON.stringify(
        {
          syntheticData: true,
          source: "RiderUI.tsx rendered with react-native-web",
          layouts: results,
        },
        null,
        2,
      ),
    );
    console.log(
      `Rendered ${results.length} layouts plus dark appearance. No horizontal overflow. Output: artifacts/rider-ui`,
    );
  } finally {
    await Promise.race([send("Browser.close").catch(() => {}), pause(1500)]);
    socket.close();
    browser.kill();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
