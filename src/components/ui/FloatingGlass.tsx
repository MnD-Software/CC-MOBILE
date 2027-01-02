import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/theme/ThemeProvider";

type GlassProps = {
  radius: number;
  solid: boolean;
};

// One glass layer behind the controls keeps the icons and moving pill sharp.
function GlassMaterial({ radius, solid }: GlassProps) {
  const { colors, isDark, highContrast } = useTheme();
  if (solid || highContrast)
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}
      />
    );
  // Reproduce the light falloff without sampling the scrolling list on Android.
  if (Platform.OS === "android")
    return (
      <LinearGradient
        pointerEvents="none"
        colors={
          isDark
            ? [
                "rgba(31,27,32,0.96)",
                "rgba(22,20,24,0.91)",
                "rgba(26,23,28,0.96)",
              ]
            : [
                "rgba(255,255,255,0.97)",
                "rgba(255,255,255,0.89)",
                "rgba(252,251,252,0.96)",
              ]
        }
        style={StyleSheet.absoluteFill}
      />
    );
  // Keep the native material separate from the animated selection and labels.
  if (
    Platform.OS === "ios" &&
    isLiquidGlassAvailable() &&
    isGlassEffectAPIAvailable()
  )
    return (
      <GlassView
        pointerEvents="none"
        glassEffectStyle="clear"
        colorScheme={isDark ? "dark" : "light"}
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, borderCurve: "circular" },
        ]}
      />
    );
  if (Platform.OS === "ios")
    return (
      <BlurView
        pointerEvents="none"
        intensity={42}
        tint={
          isDark
            ? "systemUltraThinMaterialDark"
            : "systemUltraThinMaterialLight"
        }
        style={StyleSheet.absoluteFill}
      />
    );
  const tint = isDark ? "rgba(18,18,20,0.23)" : "rgba(255,255,255,0.20)";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <BlurView
        intensity={36}
        tint={isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
    </View>
  );
}

// The host clips the whole surface once. The highlight spans the full width,
// so both ends get the same reflection even as the selection moves.
export function FloatingGlass(props: GlassProps) {
  const { isDark, highContrast } = useTheme();
  // Dark blur already provides contrast. Keep reflections at the rim to
  // avoid laying a second film over the content as the page moves.
  const rimOnly = Platform.OS !== "web" || isDark;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={StyleSheet.absoluteFill}
    >
      <GlassMaterial {...props} />
      {!props.solid && !highContrast && (
        <LinearGradient
          pointerEvents="none"
          colors={
            rimOnly
              ? [
                  "rgba(255,255,255,0.32)",
                  "rgba(255,255,255,0)",
                  "rgba(255,255,255,0)",
                  "rgba(255,255,255,0.15)",
                ]
              : [
                  "rgba(255,255,255,0.82)",
                  "rgba(255,255,255,0.35)",
                  "rgba(255,255,255,0.38)",
                  "rgba(255,255,255,0.64)",
                ]
          }
          locations={rimOnly ? [0, 0.05, 0.95, 1] : [0, 0.09, 0.9, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}
