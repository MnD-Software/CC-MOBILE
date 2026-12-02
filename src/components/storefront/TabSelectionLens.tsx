import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { GlassSurface, useReducedTransparency } from "./GlassSurface";

/** One pink glass lens moves behind the tab controls; it never handles touches. */
export function TabSelectionLens({
  interactive = false,
}: {
  interactive?: boolean;
}) {
  const { colors, isDark, highContrast } = useTheme();
  const reducedTransparency = useReducedTransparency();
  return (
    <GlassSurface
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      interactive={interactive}
      translucent
      glassStyle="clear"
      tintColor={isDark ? "rgba(236,0,140,0.20)" : "rgba(236,0,140,0.12)"}
      style={[
        styles.lens,
        {
          borderColor: highContrast
            ? colors.brandStrong
            : isDark
              ? "rgba(255,190,225,0.28)"
              : "rgba(195,31,119,0.20)",
        },
      ]}
    >
      {!highContrast && !reducedTransparency ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <LinearGradient
            colors={
              isDark
                ? [
                    "rgba(255,206,234,0.16)",
                    "rgba(236,0,140,0.10)",
                    "rgba(236,0,140,0.22)",
                    "rgba(255,210,236,0.08)",
                  ]
                : [
                    "rgba(255,255,255,0.62)",
                    "rgba(255,213,237,0.28)",
                    "rgba(236,0,140,0.10)",
                    "rgba(255,255,255,0.26)",
                  ]
            }
            locations={[0, 0.34, 0.72, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[
              isDark ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.70)",
              "rgba(255,255,255,0)",
            ]}
            style={styles.reflectedCap}
          />
          <LinearGradient
            colors={[
              "rgba(255,255,255,0)",
              isDark ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.30)",
              "rgba(255,255,255,0)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.25 }}
            style={styles.glint}
          />
          <View
            style={[
              styles.rim,
              {
                borderTopColor: isDark
                  ? "rgba(255,255,255,0.32)"
                  : "rgba(255,255,255,0.96)",
              },
            ]}
          />
        </View>
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  lens: { flex: 1, borderRadius: 28 },
  reflectedCap: {
    position: "absolute",
    top: 1,
    left: 3,
    right: 3,
    height: "46%",
    borderRadius: 26,
  },
  glint: {
    position: "absolute",
    top: -16,
    bottom: -16,
    left: "18%",
    width: "30%",
    transform: [{ rotate: "-22deg" }],
  },
  rim: {
    ...StyleSheet.absoluteFill,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftColor: "rgba(255,255,255,0.50)",
    borderRightColor: "rgba(236,0,140,0.12)",
    borderBottomColor: "rgba(236,0,140,0.24)",
  },
});
