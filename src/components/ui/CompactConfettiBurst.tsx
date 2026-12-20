import { memo } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";

import { celebrationPieces, gracefulFall } from "./celebration-motion";
import { useDeviceTier } from "@/design/device-tier";
const compactPieces = celebrationPieces(true);
const times = Array.from({ length: 25 }, (_, i) => i / 24);
const liteTimes = Array.from({ length: 9 }, (_, i) => i / 8);

/** Two cannons, ballistic arcs, fluttering ribbons; one native-driven clock. */
export const CompactConfettiBurst = memo(function CompactConfettiBurst({
  motion,
  testID,
  compact = false,
}: {
  motion: Animated.Value;
  testID: string;
  compact?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const tier = useDeviceTier();
  const samples = tier === "lite" ? liteTimes : times;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, { overflow: "hidden", zIndex: 100 }]}
    >
      {compactPieces.map((piece) => {
        const time = motion.interpolate({
          inputRange: [piece.delay, piece.end],
          outputRange: [0, 1],
          extrapolate: "clamp",
        });
        const velocity = width * (0.12 + ((piece.index * 13) % 78) / 100);
        const rise = piece.shower ? 0 : height * 0.68 * piece.energy;
        const opacity = 0.62 + 0.18 * piece.depth;
        const top = piece.shower ? -24 : height * 0.69;
        return (
          <Animated.View
            key={piece.index}
            style={{
              position: "absolute",
              left: piece.shower
                ? (piece.index * 43) % Math.max(1, width)
                : piece.side
                  ? width - 12
                  : 12,
              top,
              width: piece.size,
              height: piece.size * (piece.index % 8 === 0 ? 2.65 : 1.7),
              borderRadius: 1,
              borderLeftWidth: 1,
              borderLeftColor: "rgba(255,255,255,0.68)",
              backgroundColor: piece.color,
              opacity: time.interpolate({
                inputRange: samples,
                outputRange: samples.map(
                  (t) =>
                    opacity *
                    Math.min(1, t / 0.04, (1 - t) / 0.07) *
                    (0.78 + 0.22 * Math.cos(piece.phase + t * piece.flutter)),
                ),
              }),
              transform: [
                {
                  translateX: time.interpolate({
                    inputRange: samples,
                    outputRange: samples.map(
                      (t) =>
                        (piece.shower ? 0 : piece.side ? -1 : 1) *
                          velocity *
                          (1 - Math.exp(-6 * t)) +
                        Math.sin(t * piece.flutter + piece.phase) *
                          (12 + piece.depth * 7) *
                          Math.min(1, t / 0.18),
                    ),
                  }),
                },
                {
                  translateY: time.interpolate({
                    inputRange: samples,
                    outputRange: samples.map((t) =>
                      gracefulFall(
                        t,
                        rise,
                        height + 28 - top,
                        piece.drag,
                        piece.shower,
                      ),
                    ),
                  }),
                },
                {
                  rotate: time.interpolate({
                    inputRange: samples,
                    outputRange: samples.map(
                      (t) =>
                        `${piece.phase + t * piece.spin + Math.sin(piece.phase + piece.flutter * t) * 0.64}rad`,
                    ),
                  }),
                },
                {
                  scaleX: time.interpolate({
                    inputRange: samples,
                    outputRange: samples.map(
                      (t) =>
                        0.09 +
                        Math.abs(Math.cos(t * piece.flutter + piece.phase)) *
                          0.91,
                    ),
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
});
