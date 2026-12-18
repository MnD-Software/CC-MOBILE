import { StyleSheet, View, type ViewProps } from "react-native";
import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

/** A single opaque layer keeps controls legible over photos and scrolling content. */
export function GlassSurface({ style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[
        baseStyles.surface,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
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

const baseStyles = StyleSheet.create({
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
