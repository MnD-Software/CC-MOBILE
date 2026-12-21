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
}: {
  motion: Animated.Value;
  testID: string;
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
        const velocity = width * (0.1 + ((piece.index * 31) % 81) / 100);
        const rise = piece.shower ? 0 : height * 0.68 * piece.energy;
        const opacity = 0.62 + 0.18 * piece.depth;
        const top = piece.shower ? -24 : height * 0.69;
        return (
          <Animated.View
            key={piece.index}
            style={{
              position: "absolute",
              left: piece.shower
                ? width * ((piece.index * 0.61803398875) % 1)
                : piece.side
                  ? width - 12
                  : 12,
              top,
              width: piece.size,
              height: piece.size * (piece.index % 9 === 0 ? 2.65 : 1.7),
              borderRadius: 1,
              borderLeftWidth: 1,
              borderLeftColor: "rgba(255,255,255,0.68)",
              borderTopWidth: 1,
              borderTopColor: "rgba(255,255,255,0.94)",
              borderRightWidth: StyleSheet.hairlineWidth,
              borderRightColor: piece.reverse,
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
                        (Math.sin(t * piece.flutter + piece.phase) +
                          0.42 *
                            Math.sin(t * piece.flutter * 0.53 + piece.phase)) *
                          (14 + piece.depth * 8) *
                          Math.min(1, t / 0.18),
                    ),
                  }),
                },
                {
                  translateY: time.interpolate({
                    inputRange: samples,
                    outputRange: samples.map(
                      (t) =>
                        gracefulFall(
                          t,
                          rise,
                          height + 28 - top,
                          piece.drag,
                          piece.shower,
                        ) +
                        (3 + piece.depth) *
                          Math.sin(2 * t * piece.flutter + piece.phase) *
                          Math.sin(Math.PI * t),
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
