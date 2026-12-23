import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

export function MilestoneProgressBar({
  current,
  total,
  color,
  trackColor,
  label,
  active = true,
  stops = [],
}: {
  current: number;
  total: number;
  color: string;
  trackColor: string;
  label: string;
  active?: boolean;
  stops?: number[];
}) {
  const reduce = useReducedMotion();
  const focused = useScreenActive();
  const [width, setWidth] = useState(0);
  const fraction = total > 0 ? Math.max(0, Math.min(1, current / total)) : 0;
  const fill = useRef(new Animated.Value(fraction)).current;
  const phase = useRef(new Animated.Value(0)).current;
  const moving = active && focused && !reduce;
  const shimmer = moving && fraction > 0 && width > 0;
  useEffect(() => {
    phase.setValue(0);
    if (!shimmer) return;
    // One clock drives the reflections and bubbles. Never animate the balance.
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: 2600,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, shimmer]);
  useEffect(() => {
    fill.stopAnimation();
    if (!moving) {
      fill.setValue(fraction);
      return;
    }
    const motion = Animated.timing(fill, {
      toValue: fraction,
      duration: 380,
      isInteraction: false,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [fraction, moving, fill]);
  const travel = phase.interpolate({
    inputRange: [0, 0.82, 1],
    outputRange: [-62, width * fraction + 4, width * fraction + 4],
  });
  const twinkle = phase.interpolate({
    // A quiet glint as the light enters, then a brighter one at the liquid edge.
    inputRange: [0, 0.16, 0.33, 0.56, 0.78, 0.91, 1],
    outputRange: [0.12, 0.64, 0.1, 0.12, 1, 0.42, 0.12],
  });
  return (
    <View
      pointerEvents="none"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, total)}
      aria-valuenow={Math.min(Math.max(0, total), Math.max(0, current))}
      style={[styles.track, { backgroundColor: trackColor }]}
    >
      <LinearGradient
        colors={["rgba(0,0,0,0.12)", "rgba(255,255,255,0.22)"]}
        style={styles.surface}
      />
      <Animated.View
        style={{
          height: "100%",
          width: fill.interpolate({
            inputRange: [0, 1],
            outputRange: ["0%", "100%"],
          }),
        }}
      >
        <View style={[styles.surface, { backgroundColor: color }]}>
          <LinearGradient
            colors={[
              "rgba(255,255,255,0.18)",
              "rgba(255,255,255,0.54)",
              "rgba(255,255,255,0.04)",
              "rgba(0,0,0,0.18)",
              "rgba(255,255,255,0.26)",
            ]}
            locations={[0, 0.18, 0.47, 0.83, 1]}
            style={StyleSheet.absoluteFill}
          />
          {shimmer && (
            <Animated.View
              style={[styles.sweep, { transform: [{ translateX: travel }] }]}
            >
              <LinearGradient
                colors={[
                  "rgba(255,255,255,0)",
                  "rgba(255,255,255,0.58)",
                  "rgba(255,255,255,0)",
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0.35 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={[styles.bubble, { left: 8, top: 5 }]} />
              <View
                style={[
                  styles.bubble,
                  { left: 18, top: 2, width: 3, height: 3 },
                ]}
              />
              <View style={[styles.bubble, { left: 47, top: 4 }]} />
              <Ionicons
                style={{ position: "absolute", left: 28, top: 0 }}
                name="sparkles"
                size={9}
                color="#FFFFFF"
              />
            </Animated.View>
          )}
        </View>
        {fraction > 0 && (
          <View style={[styles.tip, { backgroundColor: color }]}>
            <View style={styles.pearl} />
            {shimmer ? (
              <Animated.View
                style={{
                  position: "absolute",
                  opacity: twinkle,
                  transform: [
                    {
                      scale: twinkle.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.6, 1.1],
                      }),
                    },
                  ],
                }}
              >
                <Ionicons name="sparkles" color="#FFFFFF" size={16} />
              </Animated.View>
            ) : (
              <Ionicons
                name="sparkles"
                color="#FFFFFF"
                size={12}
                style={{ position: "absolute" }}
              />
            )}
          </View>
        )}
      </Animated.View>
      {stops.map(
        (target, index) =>
          target > 0 &&
          target < total &&
          Math.abs(target - current) > 0.001 && (
            <View
              key={index}
              style={[
                styles.stop,
                {
                  left: `${(100 * target) / total}%`,
                  backgroundColor: target < current ? "#FFFFFF" : color,
                },
              ]}
            />
          ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 9, borderRadius: 9, marginHorizontal: 5, marginVertical: 2 },
  surface: { ...StyleSheet.absoluteFill, overflow: "hidden", borderRadius: 9 },
  sweep: { position: "absolute", width: 60, height: 9 },
  bubble: {
    position: "absolute",
    width: 2,
    height: 2,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.92)",
  },
  stop: {
    position: "absolute",
    top: 3,
    width: 3,
    height: 3,
    borderRadius: 2,
    marginLeft: -1.5,
  },
  tip: {
    position: "absolute",
    zIndex: 1,
    right: -6.5,
    top: -2,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  pearl: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#FFFFFF" },
});
