import type { PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { tokens } from "@/theme/tokens";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedTransparency } from "./GlassSurface";

type AuroraBackdropProps = PropsWithChildren<{
  variant?: "app" | "auth";
  style?: StyleProp<ViewStyle>;
}>;

/** Fixed reflected light on a white canvas; never covers controls or photographs. */
export function WhiteGlossBackdrop({
  backgroundColor,
}: {
  backgroundColor?: string;
}) {
  const { colors, isDark, highContrast } = useTheme();
  const reducedTransparency = useReducedTransparency();
  const canvas = backgroundColor ?? colors.background;
  if (
    isDark ||
    highContrast ||
    reducedTransparency ||
    canvas.toUpperCase() !== "#FFFFFF"
  )
    return null;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={styles.reflections}
    >
      <LinearGradient
        colors={[
          "rgba(255,255,255,0)",
          "rgba(178,190,202,0.12)",
          "rgba(255,255,255,0)",
        ]}
        locations={[0.12, 0.48, 0.86]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.7 }}
        style={styles.upperLens}
      />
      <LinearGradient
        colors={[
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.96)",
          "rgba(255,255,255,0)",
        ]}
        locations={[0.25, 0.49, 0.7]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.upperLens}
      />
      <LinearGradient
        colors={[
          "rgba(255,255,255,0)",
          "rgba(178,190,202,0.08)",
          "rgba(255,255,255,0)",
        ]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={styles.lowerLens}
      />
    </View>
  );
}

export function AuroraBackdrop({
  variant = "app",
  children,
  style,
}: AuroraBackdropProps) {
  return (
    <View
      style={[styles.canvas, variant === "auth" && styles.authCanvas, style]}
    >
      <WhiteGlossBackdrop />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: tokens.color.background,
  },
  authCanvas: {
    backgroundColor: "#FFFFFF",
  },
  reflections: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  upperLens: { position: "absolute", top: 0, left: 0, right: 0, height: "54%" },
  lowerLens: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "44%",
  },
});
