const { withGradleProperties } = require("expo/config-plugins");

// Phones use ARM processors. Expo also builds x86 and x86_64 by default, which
// only emulators need and which add about 60 MB to every directly shared APK.
const PHONE_ARCHITECTURES = "armeabi-v7a,arm64-v8a";

module.exports = function withPhoneArchitectures(config) {
  return withGradleProperties(config, (result) => {
    result.modResults = [
      ...result.modResults.filter(
        (item) =>
          ![
            "reactNativeArchitectures",
            "android.enableMinifyInReleaseBuilds",
            "android.enableShrinkResourcesInReleaseBuilds",
          ].includes(item.key),
      ),
      {
        type: "property",
        key: "reactNativeArchitectures",
        value: PHONE_ARCHITECTURES,
      },
      {
        type: "property",
        key: "android.enableMinifyInReleaseBuilds",
        value: "true",
      },
      {
        type: "property",
        key: "android.enableShrinkResourcesInReleaseBuilds",
        value: "true",
      },
    ];
    return result;
  });
};
