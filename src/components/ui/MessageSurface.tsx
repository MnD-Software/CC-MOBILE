import { Platform, StyleSheet, View, type ViewProps } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useGlassSettings } from "@/design/GlassProvider";
import { useTheme } from "@/theme/ThemeProvider";

export function MessageSurface({
  floating = false,
  style,
  children,
  ...props
}: ViewProps & { floating?: boolean }) {
  const { colors, isDark, highContrast } = useTheme();
  const { solid, blurTarget } = useGlassSettings();
  const opaque = solid || highContrast;
  // Inline Android notices are inside the screen capture. Only overlay
  // siblings may sample that target without capturing their own contents.
  const android = Platform.OS === "android";
  const blur =
    !opaque &&
    (!android || (floating && Number(Platform.Version) >= 31 && !!blurTarget));
  const tint = isDark
    ? "systemUltraThinMaterialDark"
    : "systemUltraThinMaterialLight";
  return (
    <View
      {...props}
      style={[
        style,
        {
          overflow: "hidden",
          backgroundColor: opaque ? colors.surfaceRaised : "transparent",
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: opaque
            ? colors.borderStrong
            : isDark
              ? "rgba(255,255,255,0.24)"
              : "rgba(27,18,26,0.16)",
          borderTopColor: opaque
            ? colors.borderStrong
            : isDark
              ? "rgba(255,255,255,0.43)"
              : "rgba(255,255,255,0.96)",
        },
      ]}
    >
      {!opaque && (
        <View
          pointerEvents="none"
          accessible={false}
          style={StyleSheet.absoluteFill}
        >
          {blur && (
            <BlurView
              style={StyleSheet.absoluteFill}
              intensity={52}
              blurTarget={android ? blurTarget : undefined}
              blurMethod="dimezisBlurViewSdk31Plus"
              tint={Platform.OS === "ios" ? tint : isDark ? "dark" : "light"}
            />
          )}
          <LinearGradient
            colors={
              isDark
                ? blur
                  ? ["rgba(50,49,54,0.68)", "rgba(15,15,19,0.63)"]
                  : ["rgba(48,47,52,0.94)", "rgba(21,21,24,0.90)"]
                : blur
                  ? ["rgba(255,255,255,0.76)", "rgba(255,255,255,0.56)"]
                  : ["rgba(255,255,255,0.96)", "rgba(249,248,251,0.87)"]
            }
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.7, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}
      {children}
    </View>
  );
}
