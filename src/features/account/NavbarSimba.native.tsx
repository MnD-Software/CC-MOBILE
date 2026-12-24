import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  interpolate,
  SensorType,
  useFrameCallback,
  useAnimatedSensor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import { useScreenActive } from "@/design/useScreenActive";
import { navbarPet, navbarRoutine } from "./PixelSimba";
import {
  advanceBalance,
  initialBalance,
  filteredTilt,
  rimFall,
  sampleTrack,
  struggleDuration,
} from "./simba-balance";

const {
  width,
  height,
  source,
  frameCount,
  walking,
  running,
  runFrames,
  still,
  blink,
  fallFrames,
  crouch,
} = navbarPet;

export function NavbarSimba() {
  const active = useScreenActive(true);
  const [distance, setDistance] = useState(0);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        left: 28,
        right: 28,
        top: 1 - height,
        height,
        zIndex: 2,
      }}
      onLayout={({ nativeEvent }) =>
        setDistance(Math.max(0, Math.floor(nativeEvent.layout.width) - width))
      }
    >
      {active && distance >= 16 && (
        <Walker key={distance} distance={distance} />
      )}
    </View>
  );
}

function Walker({ distance }: { distance: number }) {
  const motion = useMemo(() => navbarRoutine(distance), [distance]);
  const balance = useSharedValue(initialBalance);
  // Read the hardware accelerometer directly. Some devices have no fused
  // gravity sensor. Keep the smoothing and motion entirely on the UI thread.
  const slope = useSharedValue(0);
  const { sensor } = useAnimatedSensor(SensorType.ACCELEROMETER, {
    interval: 32,
    adjustToInterfaceOrientation: true,
  });
  useFrameCallback(
    useCallback(
      ({
        timeSincePreviousFrame,
      }: {
        timeSincePreviousFrame: number | null;
      }) => {
        "worklet";
        const current = balance.value;
        const dt = timeSincePreviousFrame ?? 0;
        slope.value = filteredTilt(slope.value, sensor.value, dt);
        const next = advanceBalance(current, slope.value, dt, distance, motion);
        if (next !== current) balance.value = next;
      },
      [balance, sensor, slope, distance, motion],
    ),
  );

  const pose = useDerivedValue(() => {
    const { mode, time, x, facing, elapsed, velocity, side } = balance.value;
    if (mode === "struggle") {
      // Dig in, quicken the paws, then tuck them in before sliding tail first.
      const p = elapsed / struggleDuration;
      const stride = 2.8 * p + 1.8 * p * p;
      const bob = Math.sin(2 * Math.PI * stride);
      const spent = p > 0.9;
      return {
        x,
        facing,
        opacity: 1,
        y: spent ? 0 : -1.6 * bob * bob,
        angle:
          facing * interpolate(p, [0, 0.18, 0.7, 0.9, 1], [0, 10, 13, 5, -2]),
        frame: spent
          ? crouch
          : running + (Math.floor(stride * runFrames) % runFrames),
      };
    }
    if (mode === "fall") {
      const slip = rimFall(elapsed);
      return {
        x: x + side * slip.x,
        y: slip.y,
        facing,
        angle: side * slip.angle,
        opacity: slip.opacity,
        frame: fallFrames[slip.pose],
      };
    }
    const lean = (velocity / distance) * 16;
    if (mode === "slide") {
      return {
        x,
        y: 0,
        angle: lean,
        facing,
        opacity: 1,
        frame: elapsed > 0 ? crouch : walking + 4,
      };
    }
    if (mode === "recover") {
      const progress = elapsed / 320;
      return {
        x,
        y: -2 * Math.sin(progress * Math.PI),
        facing,
        angle: lean * (1 - progress) * Math.cos(progress * Math.PI * 1.5),
        opacity: 1,
        frame: side ? crouch : elapsed < 105 ? blink : still,
      };
    }
    const y = sampleTrack(motion.tumble, time);
    return {
      x,
      y,
      facing,
      angle: sampleTrack(motion.tilt, time),
      opacity: sampleTrack(motion.visibility, time),
      frame: Math.round(-sampleTrack(motion.frames, time) / width),
    };
  });
  const position = useAnimatedStyle(() => {
    const { x, y, angle, facing, opacity } = pose.value;
    return {
      opacity,
      transform: [
        { translateX: x },
        { translateY: y },
        { rotate: angle + "deg" },
        { scaleX: facing },
      ],
    };
  });
  const strip = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * pose.value.frame }],
  }));
  return (
    <Animated.View style={[{ width, height, overflow: "hidden" }, position]}>
      <Animated.View style={[{ width: width * frameCount, height }, strip]}>
        <Image
          accessible={false}
          source={source}
          contentFit="fill"
          transition={0}
          style={{ width: "100%", height: "100%" }}
        />
      </Animated.View>
    </Animated.View>
  );
}
