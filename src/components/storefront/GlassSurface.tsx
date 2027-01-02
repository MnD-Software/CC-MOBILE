import { Platform, StyleSheet, View, type ViewProps } from "react-native";
import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import { useGlassSettings } from "@/design/GlassProvider";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

/** A single opaque layer keeps controls legible over photos and scrolling content. */
export function GlassSurface({ style, ...props }: ViewProps) {
  const { colors, isDark, highContrast } = useTheme();
  const { solid } = useGlassSettings();
  return (
    <View
      {...props}
      style={[
        baseStyles.surface,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
        !solid &&
          !highContrast &&
          (isDark ? baseStyles.darkEdge : baseStyles.lightEdge),
      ]}
    />
  );
}

export function GlassLoading({ label = "Loading" }: { label?: string }) {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.brandStrong} size="small" />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

const androidShadow =
  Platform.OS === "android" && Number(Platform.Version) >= 28;
const baseStyles = StyleSheet.create({
  // A border-box shadow follows the actual curve even on clipped photo cards.
  lightEdge:
    Platform.OS === "ios" || androidShadow
      ? {
          shadowOpacity: 0,
          boxShadow: "0px 2px 6px rgba(44,23,37,0.065)",
        }
      : {},
  darkEdge:
    Platform.OS === "ios"
      ? {
          shadowOpacity: 0,
          boxShadow:
            "0px 2px 7px rgba(0,0,0,0.23), inset 0px 1px 0px rgba(255,255,255,0.055)",
        }
      : androidShadow
        ? { boxShadow: "0px 2px 7px rgba(0,0,0,0.23)" }
        : {},
  surface: {
    overflow: "hidden",
    borderCurve: "continuous",
    borderWidth: 1,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: tokens.radius.lg,
  },
  loadingText: {
    color: tokens.color.muted,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "800",
  },
});
