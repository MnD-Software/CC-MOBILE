import { Platform, StyleSheet, View, type ViewProps } from "react-native";
import { FloatingGlass } from "./FloatingGlass";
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
  const radius = StyleSheet.flatten(style)?.borderRadius;
  const corner = typeof radius === "number" ? radius : 16;
  const target =
    Platform.OS === "android" && !floating ? undefined : blurTarget;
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
          borderRadius: corner,
          borderCurve: "circular",
        },
      ]}
    >
      {!opaque && (
        <FloatingGlass radius={corner} solid={false} blurTarget={target} />
      )}
      {children}
    </View>
  );
}
