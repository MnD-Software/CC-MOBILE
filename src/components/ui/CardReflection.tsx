import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// Kept behind the lettering. Only the fine rim remains in reduced motion.
export function CardReflection({
  active = true,
  pressScale,
}: {
  active?: boolean;
  pressScale?: Animated.Value;
}) {
  const focused = useScreenActive();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const phase = useRef(new Animated.Value(0)).current;
  const enabled = active && focused && !reduced && width > 0;
  useEffect(() => {
    phase.setValue(0);
    if (!enabled) return;
    const sweep = Animated.timing(phase, {
      toValue: 1,
      delay: 240,
      duration: 1350,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    sweep.start();
    return () => sweep.stop();
  }, [enabled, phase]);

  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={styles.rim}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <LinearGradient
        colors={[
          "rgba(255,255,255,0.21)",
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.09)",
        ]}
        locations={[0, 0.34, 1]}
        style={StyleSheet.absoluteFill}
      />
      {enabled && (
        <Animated.View
          style={[
            styles.light,
            {
              transform: [
                {
                  translateX: phase.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-width * 0.65, width * 1.1],
                  }),
                },
                { skewX: "-23deg" },
              ],
            },
          ]}
        >
          <LinearGradient
            colors={[
              "rgba(255,255,255,0)",
              "rgba(255,255,255,0.24)",
              "rgba(255,255,255,0.04)",
              "rgba(255,255,255,0.13)",
              "rgba(255,255,255,0)",
            ]}
            locations={[0, 0.45, 0.48, 0.57, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
      {enabled && pressScale && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: pressScale.interpolate({
                inputRange: [0.975, 1],
                outputRange: [0.42, 0],
                extrapolate: "clamp",
              }),
            },
          ]}
        >
          <LinearGradient
            colors={["#FFFFFF", "rgba(255,255,255,0)"]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.35, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rim: {
    ...StyleSheet.absoluteFill,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.24)",
    borderTopColor: "rgba(255,255,255,0.78)",
  },
  light: { position: "absolute", top: 0, bottom: 0, width: "44%" },
});
