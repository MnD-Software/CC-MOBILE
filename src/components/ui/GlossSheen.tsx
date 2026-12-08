import { useReducedTransparency } from "@/components/storefront/GlassSurface";
import { useTheme } from "@/theme/ThemeProvider";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/**
 * A liquid-glass specular layer for filled surfaces: a bright upper lens,
 * a soft horizon and a faint lower bounce light. Purely decorative, so it is
 * hidden from accessibility and never intercepts touches.
 */
export function GlossSheen({
  strength = 1,
  highlight = true,
  surface = false,
}: {
  strength?: number;
  highlight?: boolean;
  /** White cards and fields need a faint refracted edge as well as white light. */
  surface?: boolean;
}) {
  const { isDark, highContrast } = useTheme();
  const reducedTransparency = useReducedTransparency();
  if (highContrast || reducedTransparency) return null;
  const a = (value: number) =>
    `rgba(255,255,255,${Math.max(0, Math.min(1, value * strength * (isDark ? 0.5 : 1))).toFixed(3)})`;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}
    >
      <LinearGradient
        colors={
          surface
            ? [
                a(0.6),
                a(0.04),
                `rgba(151,168,184,${(0.075 * Math.max(0, Math.min(1, strength))).toFixed(3)})`,
                a(0.24),
              ]
            : [a(0.25), a(0.04), a(0), a(0.08)]
        }
        locations={[0, 0.36, 0.88, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[a(surface ? 0.72 : 0.26), a(0)]}
        style={{
          position: "absolute",
          top: 1,
          left: 2,
          right: 2,
          height: "40%",
          borderRadius: 24,
        }}
      />
      {highlight ? (
        <View
          style={{
            ...StyleSheet.absoluteFill,
            borderRadius: 18,
            borderWidth: StyleSheet.hairlineWidth,
            borderTopColor: a(0.9),
            borderLeftColor: a(0.55),
            borderRightColor: surface ? "rgba(151,168,184,0.10)" : a(0.08),
            borderBottomColor: surface ? "rgba(151,168,184,0.18)" : a(0.18),
          }}
        />
      ) : null}
    </View>
  );
}
