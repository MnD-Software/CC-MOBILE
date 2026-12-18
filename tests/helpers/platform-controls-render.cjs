require("../register.cjs");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const native = require("react-native-web");
const { renderToStaticMarkup } = require("react-dom/server");
const { tokens } = require("../../src/theme/tokens.ts");
const { darkColors } = require("../../src/theme/appearance.ts");
const root = path.resolve(__dirname, "../..");
const el = React.createElement;

function controls(platform = "ios", dark = false) {
  const colors = dark ? darkColors : tokens.color;
  const presses = [];
  class Value {
    constructor(value) {
      this.value = value;
    }
    interpolate({ outputRange }) {
      return outputRange.at(-1);
    }
    setValue(value) {
      this.value = value;
    }
  }
  const animatedView = ({ style, ...props }) => {
    const flat = native.StyleSheet.flatten(style) || {};
    return el(native.View, { ...props, style: { ...flat, opacity: 1 } });
  };
  const mocks = {
    react: React,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": {
      ...native,
      Platform: { ...native.Platform, OS: platform },
      Pressable: (props) => {
        presses.push(props);
        return el(native.Pressable, props);
      },
      Modal: ({ visible, children }) =>
        visible
          ? el(
              native.View,
              { style: { position: "absolute", inset: 0 } },
              children,
            )
          : null,
      Animated: {
        View: animatedView,
        Value,
        timing: () => ({ start() {}, stop() {} }),
      },
    },
    "@/theme/ThemeProvider": { useTheme: () => ({ colors, isDark: dark }) },
    "@/theme/tokens": { tokens },
    "expo-image": { Image: "Image" },
    "expo-linear-gradient": { LinearGradient: native.View },
    "@/design/useReducedMotion": { useReducedMotion: () => true },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    },
    "@/components/ui/Typography": { Text: native.Text },
    "./TypingScrollView": { TypingScrollView: native.ScrollView },
    "./Typography": { Text: native.Text },
    "@/components/storefront/GlassSurface": {
      GlassSurface: (props) =>
        el(native.View, { ...props, testID: "glass-message" }),
    },
    "@expo/vector-icons/Ionicons": { __esModule: true, default: () => null },
  };
  function load(name) {
    const context = {
      exports: {},
      require: (id) => {
        if (!(id in mocks))
          throw new Error("Unexpected control dependency: " + id);
        return mocks[id];
      },
    };
    const source = fs.readFileSync(
      path.join(root, "src/components/ui", name + ".tsx"),
      "utf8",
    );
    vm.runInNewContext(
      ts.transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      }).outputText,
      context,
    );
    return context.exports[name];
  }
  mocks["./MessageSurface"] = { MessageSurface: load("MessageSurface") };
  mocks["@/components/ui/CakeCityLoader"] = {
    CakeCityLoader: load("CakeCityLoader"),
  };
  return {
    Button: load("Button"),
    ToastMessage: load("ToastMessage"),
    BottomSheet: load("BottomSheet"),
    colors,
    presses,
  };
}

function renderHTML(platform = "ios", dark = false, sheet = false) {
  const { Button, ToastMessage, BottomSheet, colors } = controls(
    platform,
    dark,
  );
  const Fixture = () =>
    el(
      native.View,
      {
        style: {
          minHeight: 840,
          padding: 24,
          gap: 16,
          backgroundColor: colors.background,
        },
      },
      el(
        native.Text,
        {
          style: {
            fontSize: 24,
            color: colors.ink,
            fontWeight: "700",
            marginBottom: 12,
          },
        },
        "Cake City",
      ),
      el(
        native.Text,
        { style: { color: colors.muted, fontSize: 14 } },
        "Control preview · " + platform + (dark ? " · dark" : ""),
      ),
      el(Button, { label: "Add to bag" }),
      el(Button, { label: "Continue shopping", variant: "secondary" }),
      el(Button, { label: "View order", variant: "outline" }),
      el(Button, { label: "Cancel", variant: "ghost" }),
      el(Button, { label: "Unavailable", disabled: true }),
      el(Button, { label: "Saving", loading: true }),
      sheet
        ? el(
            BottomSheet,
            {
              visible: true,
              title: "Delivery details",
              onClose() {},
              footer: el(Button, { label: "Save delivery details" }),
            },
            el(
              native.Text,
              { style: { color: colors.ink, fontSize: 16 } },
              "Your delivery address and instructions appear here.",
            ),
            el(Button, { label: "Use current location", variant: "outline" }),
          )
        : el(ToastMessage, { message: "Added to your bag." }),
    );
  native.AppRegistry.registerComponent("PlatformControls", () => Fixture);
  const { element, getStyleElement } = native.AppRegistry.getApplication(
    "PlatformControls",
    {},
  );
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${renderToStaticMarkup(getStyleElement())}<style>html,body,#root{margin:0;min-height:100%;background:${colors.background}}*{box-sizing:border-box}body{font-family:Arial,sans-serif}</style></head><body><div id="root">${renderToStaticMarkup(element)}</div></body></html>`;
}
module.exports = { controls, renderHTML, el, renderToStaticMarkup, native };
