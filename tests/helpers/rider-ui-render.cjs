const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const native = require("react-native-web");
const tokens = require("../../src/theme/tokens.ts").tokens;
const appearance = require("../../src/theme/appearance.ts");
const glyphs = require("@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json");
let dark = false;
const root = path.resolve(__dirname, "../..");
const logo =
  "data:image/png;base64," +
  fs
    .readFileSync(path.join(root, "assets/cake-city-logo.png"))
    .toString("base64");
const Icon = ({ name, size, color }) =>
  React.createElement(
    native.Text,
    {
      "aria-hidden": true,
      style: { fontFamily: "rider-icons", fontSize: size, color },
    },
    String.fromCodePoint(glyphs[name] || glyphs["ellipse-outline"]),
  );
const mocks = {
  "./rider-guide": require("../../src/features/logistics/rider-guide.ts"),
  "@/components/ui/CakeCityLoader": {
    CakeCityLoader: native.ActivityIndicator,
  },
  "@/components/ui/LoadingBar": {
    LoadingBar: ({ label }) =>
      el(native.ActivityIndicator, { accessibilityLabel: label }),
  },
  "@expo/vector-icons/Ionicons": { __esModule: true, default: Icon },
  react: React,
  "react/jsx-runtime": require("react/jsx-runtime"),
  "react-native": native,
  "@/components/ui/TypingScrollView": { TypingScrollView: native.ScrollView },
  "@/components/ui/MessageSurface": { MessageSurface: native.View },
  "react-native-safe-area-context": {
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  },
  "@/theme/ThemeProvider": {
    useThemedStyles: (styles) => styles,
    useTheme: () => ({
      colors: dark ? appearance.darkColors : tokens.color,
      isDark: dark,
    }),
  },
  "@/components/BrandLogo": {
    BrandLogo: ({ width }) =>
      React.createElement("img", {
        src: logo,
        alt: "Cake City",
        width,
        height: (width * 46) / 137,
      }),
  },
};
function renderModule(file) {
  const compiled = ts.transpileModule(
    fs.readFileSync(path.join(root, file), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const context = {
    exports: {},
    require: (name) => {
      if (!(name in mocks))
        throw new Error("Unexpected rider UI import: " + name);
      return mocks[name];
    },
  };
  vm.runInNewContext(compiled, context);
  return context.exports;
}
mocks["./Typography"] = { Text: native.Text };
mocks["./search-styles"] = renderModule("src/components/ui/search-styles.ts");
mocks["@/components/ui/Typography"] = mocks["./Typography"];
mocks["@/theme/tokens"] = { tokens };
mocks["@/components/ui/Input"] = renderModule("src/components/ui/Input.tsx");
mocks["@/design/useReducedMotion"] = {
  useMotionAccessibilityPreference: () => ({
    isResolved: true,
    reduceMotion: true,
  }),
};
mocks["@/components/ui/CompactTabs"] = renderModule(
  "src/components/ui/CompactTabs.tsx",
);
const ui = renderModule("src/features/logistics/RiderUI.tsx");
const sample = {
  id: 401,
  name: "TRIP/2026/00401",
  state: "started",
  date: "2026-12-16",
  origin: "Westlands branch",
  slot: "09:00 – 12:00",
  accepted: true,
  stop_count: 3,
  done_count: 1,
  km_travelled: 7.8,
  pay_total: 450,
  directions_url: null,
  gps_interval_seconds: 30,
  proof_of_delivery: "photo",
  requests: [],
  not_ready_stop_ids: [],
};
const second = {
  ...sample,
  id: 402,
  name: "TRIP/2026/00402",
  state: "sent",
  origin: "CBD branch",
  slot: "14:00 – 17:00",
  accepted: false,
  stop_count: 2,
  done_count: 0,
  km_travelled: 0,
  pay_total: 300,
};
const stop = {
  id: 9001,
  name: "Delivery 0001",
  kind_label: "Customer delivery",
  state: "en_route",
  destination: "Kilimani, Nairobi",
  pay_amount: 150,
  quoted_km: 6.2,
  actual_km: 0,
  claim_km: 0,
  review_state: "none",
};
const el = React.createElement;
sample.stops = [
  { ...stop, state: "done", destination: "Parklands, Nairobi" },
  { ...stop, id: 9002, destination: "Kilimani, Nairobi" },
  { ...stop, id: 9003, destination: "Lavington, Nairobi" },
];
second.stops = [
  { ...stop, id: 9004, state: "planned", destination: "Upper Hill, Nairobi" },
  { ...stop, id: 9005, state: "planned", destination: "South B, Nairobi" },
];
function Fixture({ screen }) {
  return el(
    ui.RiderShell,
    { name: "Alex Rider", onSignOut() {} },
    el(ui.RiderHeading, {
      title:
        screen === "earnings"
          ? "Earnings"
          : screen === "detail"
            ? "Trip details"
            : "Your trips",
      caption:
        screen === "earnings"
          ? "Your work. Your payments."
          : "Hello, Alex. Here's your dispatch list.",
      action: el(ui.RiderIconButton, {
        icon: "refresh-outline",
        label: "Refresh trips",
      }),
    }),
    screen === "detail"
      ? el(
          React.Fragment,
          null,
          el(ui.RiderGuide, {
            trip: sample,
            now: Date.parse("2026-12-16T08:50:00Z"),
          }),
          el(ui.RiderTripOverview, {
            showPay: true,
            trip: {
              ...sample,
              stops: [stop, { ...stop, id: 9002 }, { ...stop, id: 9003 }],
            },
          }),
          el(ui.RiderHeading, {
            title: "Delivery stops",
            caption: "Open a stop for directions and delivery details",
          }),
          ...["done", "en_route", "en_route"].map((state, index) =>
            el(
              ui.RiderStopCard,
              {
                showPay: true,
                key: index,
                index,
                current: index === 1,
                stop: {
                  ...stop,
                  id: stop.id + index,
                  state,
                  name: `Delivery 000${index + 1}`,
                  destination: [
                    "Parklands, Nairobi",
                    "Kilimani, Nairobi",
                    "Lavington, Nairobi",
                  ][index],
                },
              },
              null,
            ),
          ),
          el(
            ui.RiderSection,
            { title: "Contact dispatch", icon: "chatbubble-ellipses-outline" },
            null,
          ),
        )
      : el(
          React.Fragment,
          null,
          el(ui.RiderNavigation, {
            page: screen === "earnings" ? "earnings" : "trips",
            onChange() {},
          }),
          screen === "earnings"
            ? el(
                React.Fragment,
                null,
                el(
                  ui.RiderSection,
                  { title: "Choose a date range", icon: "calendar-outline" },
                  null,
                ),
                el(ui.RiderEarningsSummary, {
                  total: 3150,
                  paid: 1950,
                  pending: 1200,
                  underReview: 1,
                }),
                el(ui.RiderHeading, {
                  title: "Payment activity",
                  caption: "1–16 December 2026",
                }),
                ...[true, false, false].map((paid, index) =>
                  el(ui.RiderEarningRow, {
                    key: index,
                    date: "2026-12-16",
                    trip: `TRIP/2026/0040${index + 1}`,
                    area: ["Kilimani", "Westlands", "Lavington"][index],
                    pay: 150,
                    paid,
                    reviewState: index === 2 ? "to_review" : "none",
                  }),
                ),
              )
            : el(
                React.Fragment,
                null,
                el(ui.RiderFilters, { scope: "live", onChange() {} }),
                el(ui.RiderTripList, {
                  showPay: true,
                  now: Date.parse("2026-12-16T08:50:00Z"),
                  trips: screen === "empty" ? [] : [sample, second],
                  scope: "live",
                  onSelect() {},
                }),
              ),
        ),
  );
}
function renderHTML(screen = "trips", isDark = false) {
  dark = isDark;
  native.AppRegistry.registerComponent(
    "RiderDesign",
    () => () => el(Fixture, { screen }),
  );
  const { element, getStyleElement } = native.AppRegistry.getApplication(
    "RiderDesign",
    {},
  );
  const content = renderToStaticMarkup(element);
  const css = renderToStaticMarkup(getStyleElement());
  const font = fs
    .readFileSync(
      path.join(
        root,
        "node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf",
      ),
    )
    .toString("base64");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cake City rider design preview</title>${css}<style>@font-face{font-family:rider-icons;src:url(data:font/ttf;base64,${font})}html,body,#root{height:100%;margin:0;background:${isDark ? "#141016" : "#F5F4F1"}}body{font-family:Arial,sans-serif}#root{display:flex;flex-direction:column}*{box-sizing:border-box}.fixture-label{position:fixed;bottom:5px;right:8px;font:9px Arial;color:#777;pointer-events:none}</style></head><body><div id="root">${content}</div><div class="fixture-label">Design preview · sample data</div></body></html>`;
}
module.exports = {
  ui,
  sample,
  second,
  stop,
  renderHTML,
  renderToStaticMarkup,
  el,
  setDark: (value) => {
    dark = value;
  },
};
