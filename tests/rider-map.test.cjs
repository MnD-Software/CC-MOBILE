require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  riderMapPoints,
  riderMapRegion,
  riderDirectionsUrl,
} = require("../src/features/logistics/rider-map-model.ts");

test("native rider map renders embedded numbered stops and missing-location feedback", () => {
  const fs = require("node:fs");
  const vm = require("node:vm");
  const ts = require("typescript");
  const React = require("react");
  const {
    ui,
    el,
    stop,
    renderToStaticMarkup,
  } = require("./helpers/rider-ui-render.cjs");
  const maps = {
    __esModule: true,
    default: React.forwardRef(({ children, showsUserLocation }, ref) =>
      el(
        "div",
        {
          "data-native-map": "true",
          "data-user-location": String(showsUserLocation),
        },
        children,
      ),
    ),
    Marker: ({ title, coordinate, children }) =>
      el(
        "span",
        {
          title,
          "data-lat": coordinate.latitude,
          "data-lng": coordinate.longitude,
        },
        children,
      ),
  };
  const mocks = {
    react: React,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": require("react-native-web"),
    "react-native-maps": maps,
    "react-native-webview": {
      WebView: ({ source, onShouldStartLoadWithRequest, originWhitelist }) => {
        assert.equal(
          onShouldStartLoadWithRequest({ url: "comgooglemaps://route" }),
          false,
        );
        assert.equal(
          onShouldStartLoadWithRequest({
            url: "https://attacker.example/maps",
          }),
          false,
        );
        assert.equal(onShouldStartLoadWithRequest({ url: source.uri }), true);
        assert.deepEqual(Array.from(originWhitelist), ["*"]);
        return el("div", { "data-road-route": source.uri });
      },
    },
    "expo-constants": { __esModule: true, default: {} },
    expo: { isRunningInExpoGo: () => true },
    "./RiderUI": ui,
    "./rider-map-model": { riderMapPoints, riderMapRegion, riderDirectionsUrl },
  };
  const context = {
    exports: {},
    require: (name) => {
      if (!(name in mocks))
        throw new Error("Unexpected map dependency: " + name);
      return mocks[name];
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync(
        require("node:path").join(
          __dirname,
          "../src/features/logistics/RiderMap.native.tsx",
        ),
        "utf8",
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      },
    ).outputText,
    context,
  );
  const Map = context.exports.default;
  const html = renderToStaticMarkup(
    el(Map, { stops: [stop, { ...stop, id: 9002, lat: -1.3, lng: 36.8 }] }),
  );
  assert.match(html, /data-native-map="true"/);
  assert.match(html, /title="Stop 2"/);
  assert.match(html, /data-user-location="false"/);
  assert.match(html, /Fit stops/);
  assert.match(html, /1 of 2 stops/);
  assert.doesNotMatch(html, /href=|iframe/);
  const empty = renderToStaticMarkup(el(Map, { stops: [stop] }));
  assert.match(empty, /Dispatch has not added map locations/);
  assert.doesNotMatch(empty, /data-native-map/);
  const route =
    "https://www.google.com/maps/dir/?api=1&origin=-1.3,36.8&destination=-1.2,36.9&waypoints=-1.25,36.85";
  const road = renderToStaticMarkup(
    el(Map, { stops: [], directionsUrl: route }),
  );
  assert.match(road, /Dispatch road route/);
  assert.match(road, /data-road-route=/);
  assert.match(road, /origin=-1.3,36.8/);
  assert.match(road, /waypoints=-1.25,36.85/);
  assert.doesNotMatch(road, /Dispatch has not added map locations/);
});

test("dispatch directions keep origin and waypoint order and reject unsafe URLs", () => {
  const route =
    "https://www.google.com/maps/dir/?api=1&origin=HQ&waypoints=Branch%7CStop&destination=Customer";
  assert.equal(riderDirectionsUrl(route), route);
  for (const invalid of [
    null,
    "http://www.google.com/maps/dir/",
    "https://www.google.com.attacker.example/maps/dir/",
    "https://user:secret@www.google.com/maps/dir/",
    "javascript:alert(1)",
    "https://www.google.com/search?q=maps",
  ])
    assert.equal(riderDirectionsUrl(invalid), null);
});

test("rider map rejects absent and invalid coordinates without moving stop numbers", () => {
  const stops = [
    { id: 1 },
    { id: 2, lat: 0, lng: 0 },
    { id: 3, lat: 91, lng: 36 },
    { id: 4, lat: -1.3, lng: Infinity },
    {
      id: 5,
      lat: -1.3,
      lng: 36.8,
      destination: "Delivery address",
      state: "en_route",
    },
  ];
  const points = riderMapPoints(stops);
  assert.equal(points.length, 1);
  assert.equal(points[0].number, 5);
  assert.equal(points[0].latitude, -1.3);
  assert.equal(points[0].longitude, 36.8);
  assert.equal(points[0].title, "Delivery address");
  assert.deepEqual(riderMapPoints([]), []);
  assert.equal(riderMapPoints([stops[4]], 3)[0].number, 4);
});

test("map bounds include every delivery and give a single stop a useful zoom", () => {
  const points = riderMapPoints([
    { id: 1, lat: -1.3, lng: 36.8 },
    { id: 2, lat: -1.2, lng: 36.9 },
  ]);
  const region = riderMapRegion(points);
  for (const point of points) {
    assert.ok(
      Math.abs(point.latitude - region.latitude) < region.latitudeDelta / 2,
    );
    assert.ok(
      Math.abs(point.longitude - region.longitude) < region.longitudeDelta / 2,
    );
  }
  assert.equal(riderMapRegion(points.slice(0, 1)).latitudeDelta, 0.015);
});
