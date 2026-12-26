const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, modules) {
  const context = {
    exports: {},
    URL,
    require(name) {
      if (name in modules) return modules[name];
      if (name === "./customer-reference")
        return load("src/features/commerce/customer-reference.ts", {});
      if (name === "zod") return require(name);
      throw new Error("Unexpected dependency: " + name);
    },
  };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    context,
  );
  return context.exports;
}

test("in-app payment navigation blocks websites and external apps while handling the secure return", () => {
  const { paymentNavigation } = load("src/features/commerce/InAppPayment.tsx", {
    "react/jsx-runtime": {},
    "react-native": {},
    "react-native-webview": {},
    react: {},
    "@/components/ui/Button": {},
    "@/components/ui/CakeCityLoader": {},
    "@/components/ui/Commerce": {},
    "@/config/env": { env: { apiUrl: "https://app.example.com" } },
  });
  assert.equal(paymentNavigation("https://pay.pesapal.com/pay"), "allow");
  assert.equal(paymentNavigation("https://bank.example.com/3ds"), "allow");
  assert.equal(
    paymentNavigation(
      "https://app.example.com/v1/payments/pesapal/return?status=success",
    ),
    "complete",
  );
  for (const url of [
    "https://cakecity.co.ke/checkout",
    "https://www.cakecity.co.ke/my-account",
    "intent://pay",
    "tel:0712345678",
    "http://pay.pesapal.com",
    "https://user:password@pay.pesapal.com/pay",
    "javascript:alert(1)",
  ])
    assert.equal(paymentNavigation(url), "block", url);
});

test("imported artwork is served by the app even when its original website is unavailable", () => {
  const { appMedia } = load("src/features/commerce/app-media.ts", {
    "@/config/env": { env: { apiUrl: "https://app.example.com" } },
  });
  const image = "https://cakecity.co.ke/wp-content/cake.avif";
  assert.equal(
    appMedia(image),
    "https://app.example.com/v1/app-media/source?url=" +
      encodeURIComponent(image),
  );
  assert.equal(
    appMedia("/v1/app-media/abc"),
    "https://app.example.com/v1/app-media/abc",
  );
  for (const old of [
    "/__cakecity-review",
    "http://old-laptop.local:8085/__cakecity-review",
    "https://cc-mobile-1.onrender.com",
  ]) {
    assert.equal(
      appMedia(old + "/v1/app-media/source?url=" + encodeURIComponent(image)),
      "https://app.example.com/v1/app-media/source?url=" +
        encodeURIComponent(image),
    );
  }
  assert.equal(
    appMedia("https://example.org/other.jpg"),
    "https://example.org/other.jpg",
  );
});

test("order and payment requests address only app-owned routes with authenticated access", async () => {
  const calls = [];
  const order = {
    reference: "APP-20261103-1234567890ABCDEF",
    channel: "app",
    environment: "live",
    payment_account: "app-v1",
    status: "awaiting_payment",
    payment_state: "pending",
    total_minor: 250000,
    currency: "KES",
    created_at: "2026-11-03T08:00:00+00:00",
    paid_at: null,
  };
  const { appOrders } = load("src/features/commerce/app-orders.ts", {
    "@/features/logistics/delivery-feedback": load(
      "src/features/logistics/delivery-feedback.ts",
      {},
    ),
    "@/api/client": {
      api: {
        get: async (...args) => {
          calls.push(args);
          return args[0] === "/v1/app-orders"
            ? { data: [order], next_cursor: null }
            : order;
        },
        post: async (...args) => {
          calls.push(args);
          return order;
        },
      },
    },
  });
  await appOrders.list();
  await appOrders.detail(order.reference);
  await appOrders.start(order.reference);
  await appOrders.verify(order.reference);
  assert.equal(calls.length, 4);
  for (const call of calls) {
    assert.doesNotMatch(call[0], /https?:|website|woocommerce/);
    assert.equal(call.at(-1).auth, true);
  }
});

test("app receipt exports are escaped, app-referenced and require verified payment", () => {
  const { appReceiptHtml } = load("src/features/commerce/app-receipt.ts", {
    "./receipt-logo": load("src/features/commerce/receipt-logo.ts", {}),
    "../../theme/tokens": load("src/theme/tokens.ts", {}),
  });
  assert.throws(() => appReceiptHtml({ paid_at: null }), /verified payment/);
  const order = {
    reference: "APP-20261103-ABC",
    environment: "sandbox",
    paid_at: "2026-11-03T10:00:00+03:00",
    tracking_id: "provider-123",
    payment_state: "completed",
    total_minor: 250000,
    snapshot: {
      checkout: { billing: { kra_pin: "LEGACY-PIN" } },
      subtotal_minor: 250000,
      delivery_minor: 0,
      discount_minor: 0,
      tax_minor: 0,
      lines: [
        {
          name: '<script>alert("test")</script>',
          quantity: 1,
          line_minor: 250000,
          unit_minor: 250000,
          selection: { size: "1kg" },
        },
      ],
    },
  };
  const html = appReceiptHtml(order);
  assert.doesNotMatch(html, /LEGACY-PIN|KRA PIN/i);
  assert.match(html, /RCPT-APP-20261103-ABC/);
  const short = appReceiptHtml({ ...order, order_number: "CC001234" });
  assert.match(short, /R001234/);
  assert.match(short, /CC001234/);
  assert.doesNotMatch(short, /APP-20261103-ABC/);
  assert.match(html, /<img class="logo" src="data:image\/png;base64,/);
  assert.doesNotMatch(html, /<h1>Cake City<\/h1>/);
  assert.match(html, /SANDBOX/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>|https?:\/\//);
  assert.match(html, /not an eTIMS tax invoice/);
});

test("commerce stays app-owned and both policies open in the app", () => {
  for (const file of [
    "src/features/commerce/PesapalCheckoutForm.tsx",
    "src/features/commerce/AppOrdersScreen.tsx",
    "src/features/account/OrdersScreen.tsx",
    "src/features/commerce/api.ts",
  ]) {
    const source = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      source,
      /LegacyWebsiteCheckoutForm|fetchWebsiteOrder|prepareWebsiteCheckoutCart|websiteOrderUrl|Linking\.openURL|cakecity\.co\.ke/,
      file,
    );
  }
  const legal = fs.readFileSync("app/legal.tsx", "utf8");
  assert.doesNotMatch(
    legal,
    /LegacyWebsiteCheckoutForm|fetchWebsiteOrder|prepareWebsiteCheckoutCart|websiteOrderUrl/,
  );
  assert.doesNotMatch(legal, /Linking\.openURL/);
  for (const slug of ["privacy-policy", "terms-and-conditions"])
    assert.ok(legal.includes('slug: "' + slug + '"'));
  assert.equal(
    require("../src/features/account/website-privacy.json").source,
    "https://cakecity.co.ke/privacy-policy/",
  );
});

function receiptExporter(os, granted = true) {
  const removed = [],
    writes = [],
    shared = [];
  const api = load("src/features/commerce/receipt-export.ts", {
    "react-native": { Platform: { OS: os } },
    "./app-receipt": { appReceiptHtml: () => "<main>Receipt</main>" },
    "expo-print": {
      printToFileAsync: async () => ({ uri: "cache/generated.pdf" }),
    },
    "expo-sharing": {
      isAvailableAsync: async () => true,
      shareAsync: async (uri) => shared.push(uri),
    },
    "expo-file-system/legacy": {
      StorageAccessFramework: {
        requestDirectoryPermissionsAsync: async () => ({
          granted,
          directoryUri: "documents",
        }),
        createFileAsync: async (dir, file, type) => {
          assert.equal(type, "application/pdf");
          return dir + "/" + file;
        },
      },
      EncodingType: { Base64: "base64" },
      readAsStringAsync: async () => "pdfbytes",
      writeAsStringAsync: async (uri, data) => writes.push([uri, data]),
      copyAsync: async ({ from, to }) => writes.push([to, from]),
      deleteAsync: async (uri) => removed.push(uri),
    },
  });
  return { ...api, removed, writes, shared };
}
test("Android writes only to a chosen folder and cleans temporary PDFs on cancellation", async () => {
  for (const granted of [true, false]) {
    const api = receiptExporter("android", granted);
    const result = await api.downloadReceipt({ reference: "CC/1" });
    assert.deepEqual(
      api.writes,
      granted ? [["documents/Cake-City-Receipt-CC-1.pdf", "pdfbytes"]] : [],
    );
    assert.match(result, granted ? /saved to/ : /not saved/);
    assert.deepEqual(api.removed, ["cache/generated.pdf"]);
  }
});
test("iOS shares a named receipt and releases both temporary files", async () => {
  const api = receiptExporter("ios");
  await api.downloadReceipt({ reference: "CC-1" });
  assert.deepEqual(api.shared, ["cache/Cake-City-Receipt-CC-1.pdf"]);
  assert.deepEqual(api.removed, [...api.shared, "cache/generated.pdf"]);
});
test("web receipts expose a print action and handle blocked windows", async () => {
  const api = receiptExporter("web");
  const order = { reference: "CC-1" };
  await assert.rejects(api.downloadReceipt(order), /pop-ups/);
  let button,
    printed = false;
  const page = {
    document: {
      open() {},
      write(html) {
        assert.match(html, /Receipt/);
      },
      close() {},
      createElement: () => ({
        append(child) {
          button = child;
        },
      }),
      body: { prepend() {} },
    },
    print() {
      printed = true;
    },
  };
  await api.downloadReceipt(order, page);
  assert.match(button.textContent, /Download PDF/);
  button.onclick();
  assert.equal(printed, true);
});
