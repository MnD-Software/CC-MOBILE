import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// Kept behind the lettering. Only the fine rim remains in reduced motion.
export function CardReflection({
  active = true,
  turn,
  radius,
}: {
  active?: boolean;
  turn: Animated.Value;
  radius: number;
}) {
  const focused = useScreenActive();
  const { reduceMotion } = useMotionAccessibilityPreference();
  const period = 5400;
  const [width, setWidth] = useState(0);
  const phase = useRef(new Animated.Value(0)).current;
  const enabled = active && focused && !reduceMotion && width > 0;
  useEffect(() => {
    phase.setValue(0);
    if (!enabled) return;
    const sweep = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: period,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    sweep.start();
    return () => sweep.stop();
  }, [enabled, period, phase]);

  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[styles.rim, { borderRadius: radius }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <LinearGradient
        colors={[
          "rgba(255,255,255,0.44)",
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.09)",
        ]}
        locations={[0, 0.24, 1]}
        style={StyleSheet.absoluteFill}
      />
      {enabled && (
        <Animated.View
          style={[
            styles.light,
            {
              opacity: phase.interpolate({
                inputRange: [
                  0,
                  240 / period,
                  650 / period,
                  2100 / period,
                  2600 / period,
                  1,
                ],
                outputRange: [0, 0, 1, 1, 0, 0],
              }),
              transform: [
                {
                  translateX: phase.interpolate({
                    inputRange: [240 / period, 2600 / period],
                    outputRange: [-width * 0.72, width * 1.24],
                    extrapolate: "clamp",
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
              "rgba(255,255,255,0.22)",
              "rgba(255,255,255,0.58)",
              "rgba(255,255,255,0.04)",
              "rgba(255,255,255,0.21)",
              "rgba(255,255,255,0)",
            ]}
            locations={[0, 0.39, 0.44, 0.47, 0.58, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
      {!reduceMotion && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: turn.interpolate({
                inputRange: [0, 0.24, 0.5, 0.76, 1],
                outputRange: [0, 0.32, 0.65, 0.32, 0],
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
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.24)",
    borderTopColor: "rgba(255,255,255,0.78)",
  },
  light: { position: "absolute", top: 0, bottom: 0, width: "44%" },
});
