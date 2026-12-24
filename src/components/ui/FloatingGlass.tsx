import { Platform, StyleSheet, View } from "react-native";
import { BlurView, type BlurViewProps } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/theme/ThemeProvider";

type GlassProps = Pick<BlurViewProps, "blurTarget"> & {
  radius: number;
  solid: boolean;
};

// One glass layer behind the controls keeps the icons and moving pill sharp.
function GlassMaterial({ blurTarget, radius, solid }: GlassProps) {
  const { colors, isDark, highContrast } = useTheme();
  if (solid || highContrast)
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}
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
  const blur =
    Platform.OS !== "android" ||
    (Number(Platform.Version) >= 31 && !!blurTarget);
  const tint = !blur
    ? isDark
      ? "rgba(20,20,22,0.76)"
      : "rgba(255,255,255,0.72)"
    : isDark
      ? "rgba(18,18,20,0.23)"
      : "rgba(255,255,255,0.20)";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {blur && (
        <BlurView
          blurTarget={Platform.OS === "android" ? blurTarget : undefined}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={36}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
      )}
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
  const rimOnly = Platform.OS === "ios" || isDark;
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
