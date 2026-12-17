const GOOGLE_SIGN_IN_PLUGIN = "@react-native-google-signin/google-signin";
const GOOGLE_IOS_CLIENT_ID_SUFFIX = ".apps.googleusercontent.com";

function configuredGooglePlugin() {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!clientId) return null;

  if (!clientId.endsWith(GOOGLE_IOS_CLIENT_ID_SUFFIX)) {
    throw new Error(
      `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with ${GOOGLE_IOS_CLIENT_ID_SUFFIX}`,
    );
  }

  const clientPrefix = clientId.slice(0, -GOOGLE_IOS_CLIENT_ID_SUFFIX.length);
  return [
    GOOGLE_SIGN_IN_PLUGIN,
    { iosUrlScheme: `com.googleusercontent.apps.${clientPrefix}` },
  ];
}

module.exports = ({ config }) => {
  const googlePlugin = configuredGooglePlugin();
  const plugins = (config.plugins ?? []).filter(
    (plugin) =>
      (Array.isArray(plugin) ? plugin[0] : plugin) !== GOOGLE_SIGN_IN_PLUGIN,
  );
  if (googlePlugin) plugins.push(googlePlugin);
  plugins.push([
    "expo-audio",
    {
      microphonePermission:
        "Cake City uses your microphone only when you record a voice command.",
      enableBackgroundRecording: false,
      enableBackgroundPlayback: false,
    },
  ]);
  plugins.push([
    "expo-local-authentication",
    {
      faceIDPermission:
        "Cake City uses Face ID to unlock your signed-in account on this phone.",
    },
  ]);
  plugins.push(
    "expo-app-intents",
    "./plugins/with-cakecity-shortcuts",
    "./plugins/with-phone-architectures",
  );
  if (
    !plugins.some(
      (plugin) =>
        (Array.isArray(plugin) ? plugin[0] : plugin) === "expo-widgets",
    )
  ) {
    // The library generates its own Live Activity extension. No widgets[]
    // entry is needed; push delivery is not enabled without a backend sender.
    plugins.push(["expo-widgets", { enablePushNotifications: false }]);
  }
  if (
    !plugins.some(
      (plugin) =>
        (Array.isArray(plugin) ? plugin[0] : plugin) === "expo-sharing",
    )
  ) {
    plugins.push("expo-sharing");
  }
  const androidGoogleMapsApiKey =
    process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  if (androidGoogleMapsApiKey)
    plugins.push(["react-native-maps", { androidGoogleMapsApiKey }]);
  const projectId =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() ||
    config.extra?.eas?.projectId ||
    "";
  if (process.env.CAKECITY_BUILD_PROFILE || process.env.EAS_BUILD_PROFILE) {
    const problems = require("./scripts/release-config.cjs").releaseProblems(
      process.env,
      undefined,
      projectId,
    );
    if (problems.length) throw new Error(problems.join("\n"));
  }

  return {
    ...config,
    plugins,
    experiments: {
      ...config.experiments,
      inlineModules: {
        ...config.experiments?.inlineModules,
        watchedDirectories: [
          ...new Set([
            ...(config.experiments?.inlineModules?.watchedDirectories ?? []),
            "app-intents",
          ]),
        ],
      },
    },
    extra: {
      ...config.extra,
      riderAndroidMapConfigured: !!androidGoogleMapsApiKey,
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}),
    },
    android: {
      ...config.android,
      ...(process.env.GOOGLE_SERVICES_JSON
        ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
        : {}),
    },
  };
};
