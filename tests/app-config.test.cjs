const { test } = require("node:test");
const assert = require("node:assert/strict");
const configure = require("../app.config.js");
const config = require("../app.json").expo;

test("Android map configuration adds the SDK key while retaining other native plugins", () => {
  const saved = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  try {
    delete process.env.GOOGLE_MAPS_ANDROID_API_KEY;
    const baseline = configure({ config });
    assert.equal(baseline.extra.riderAndroidMapConfigured, false);
    process.env.GOOGLE_MAPS_ANDROID_API_KEY = "local-map-config-test";
    const mapped = configure({ config });
    assert.equal(mapped.extra.riderAndroidMapConfigured, true);
    assert.deepEqual(mapped.plugins.slice(0, -1), baseline.plugins);
    assert.deepEqual(mapped.plugins.at(-1), [
      "react-native-maps",
      { androidGoogleMapsApiKey: "local-map-config-test" },
    ]);
    assert.deepEqual(mapped.extra.eas, baseline.extra.eas);
    assert.deepEqual(mapped.android, baseline.android);
    assert.deepEqual(mapped.experiments, baseline.experiments);
  } finally {
    if (saved === undefined) delete process.env.GOOGLE_MAPS_ANDROID_API_KEY;
    else process.env.GOOGLE_MAPS_ANDROID_API_KEY = saved;
  }
});

test("resolved Expo configuration preserves iOS extension provisioning metadata", () => {
  const resolved = configure({ config });
  assert.deepEqual(resolved.extra.eas.build, config.extra.eas.build);
  assert.equal(resolved.extra.eas.projectId, config.extra.eas.projectId);
  assert.ok(
    resolved.plugins.some(
      (value) => Array.isArray(value) && value[0] === "expo-widgets",
    ),
  );
});

test("Android builds ship phone processors only, replacing Expo's emulator default", async () => {
  assert.ok(
    configure({ config }).plugins.includes(
      "./plugins/with-phone-architectures",
    ),
  );
  const plugged = require("../plugins/with-phone-architectures")({
    name: "Cake City",
    slug: "cakecity",
  });
  const result = await plugged.mods.android.gradleProperties({
    ...plugged,
    modRequest: { nextMod: (value) => value },
    modResults: [
      {
        type: "property",
        key: "reactNativeArchitectures",
        value: "armeabi-v7a,arm64-v8a,x86,x86_64",
      },
      { type: "property", key: "hermesEnabled", value: "true" },
    ],
  });
  assert.deepEqual(
    result.modResults.map((item) => [item.key, item.value]),
    [
      ["hermesEnabled", "true"],
      ["reactNativeArchitectures", "armeabi-v7a,arm64-v8a"],
    ],
  );
});

test("voice and Siri modules are configured for a new native runtime", () => {
  const resolved = configure({ config });
  const names = resolved.plugins.map((plugin) =>
    Array.isArray(plugin) ? plugin[0] : plugin,
  );
  assert.ok(names.includes("expo-audio"));
  assert.ok(names.includes("expo-app-intents"));
  assert.ok(names.includes("./plugins/with-cakecity-shortcuts"));
  assert.ok(
    resolved.experiments.inlineModules.watchedDirectories.includes(
      "app-intents",
    ),
  );
  assert.equal(resolved.version, require("../package.json").version);
  assert.equal(resolved.runtimeVersion.policy, "appVersion");
  const audio = resolved.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-audio",
  )[1];
  assert.equal(audio.enableBackgroundRecording, false);
  const picker = resolved.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-image-picker",
  )[1];
  assert.equal(
    picker.microphonePermission,
    audio.microphonePermission,
    "Photo picker must not remove the microphone permission used by voice commands",
  );
  const camera = resolved.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "expo-camera",
  )[1];
  assert.equal(
    camera.microphonePermission,
    audio.microphonePermission,
    "Camera must not remove the microphone permission used by voice commands",
  );
});
