import { svgUri } from "../../components/ui/svg-uri";
import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { authArtwork } from "../auth/authArtwork";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// One local, transparent face for every size. The wink is aligned to the
// 448-square portrait so the rest of the image never flashes or moves.
const head: number = require("../../../assets/simba-chef.png");
const eyelid = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="448" height="448" viewBox="0 0 448 448">
    <defs><linearGradient id="fur" x2="0" y2="1"><stop stop-color="#F5A100"/><stop offset="1" stop-color="#FFDE00"/></linearGradient></defs>
    <path d="M240 201 Q235 162 261 164 Q281 164 290 193 Q266 204 240 201Z" fill="url(#fur)"/>
    <path d="M244 194Q259 178 281 191" fill="none" stroke="#492008" stroke-width="6" stroke-linecap="round"/>
  </svg>`),
};
export const welcomePortraits = [head, eyelid];

function Face({ size }: { size: number }) {
  return (
    <Image
      accessible={false}
      source={authArtwork(head)}
      contentFit="contain"
      transition={0}
      style={{ width: size, height: size }}
    />
  );
}

const marks = {
  offline: "cloud-offline",
  care: "headset",
  party: "sparkles",
  rewards: "gift",
  diy: "color-palette",
} as const;

function Mark({ kind, size }: { kind: keyof typeof marks; size: number }) {
  const diameter = Math.round(size * 0.4);
  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        right: 0,
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: kind === "offline" ? "#23324C" : "#B00060",
        borderColor: "#FFFFFF",
        borderWidth: 1,
      }}
    >
      <Ionicons
        name={marks[kind]}
        size={Math.round(diameter * 0.64)}
        color="#FFFFFF"
      />
    </View>
  );
}

export function PinkSimbaPortrait({
  size,
  variant = "default",
}: {
  size: number;
  variant?: "default" | "care" | "offline" | "party";
}) {
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: size / 2,
        backgroundColor: "#FFE1ED",
      }}
    >
      <Face size={size * 0.96} />
      {variant !== "default" && <Mark kind={variant} size={size} />}
    </View>
  );
}

export function SimbaBadge({
  kind,
  size,
}: {
  kind: "rewards" | "diy";
  size: number;
}) {
  return (
    <View accessible={false} style={{ width: size, height: size }}>
      <Face size={size} />
      <Mark kind={kind} size={size} />
    </View>
  );
}

export function SignupSimba({ size }: { size: number }) {
  const active = useScreenActive();
  const reduced = useReducedMotion();
  const wink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    wink.setValue(0);
    if (!active || reduced) return;
    const frame = (toValue: number) =>
      Animated.timing(wink, {
        toValue,
        duration: toValue ? 75 : 105,
        useNativeDriver: true,
        isInteraction: false,
      });
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1550),
        frame(1),
        Animated.delay(155),
        frame(0),
        Animated.delay(3115),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, wink]);
  const style = { width: size, height: size };
  return (
    <View
      pointerEvents="none"
      style={style}
      importantForAccessibility="no-hide-descendants"
    >
      <Image
        accessible={false}
        source={authArtwork(head)}
        contentFit="contain"
        transition={0}
        style={style}
      />
      <Animated.View
        style={{ position: "absolute", top: 0, left: 0, opacity: wink }}
      >
        <Image
          accessible={false}
          source={authArtwork(eyelid)}
          contentFit="contain"
          transition={0}
          style={style}
        />
      </Animated.View>
    </View>
  );
}

export function PinkSimbaArtist({
  animate = true,
  pressed = false,
}: {
  animate?: boolean;
  pressed?: boolean;
}) {
  const reduced = useReducedMotion();
  const active = useScreenActive();
  const pose = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pose.setValue(0);
    if (!active || reduced || !animate || pressed) return;
    const beat = (toValue: number, duration: number) =>
      Animated.timing(pose, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    // A small dip and lift, then a long quiet pause.
    const greeting = Animated.loop(
      Animated.sequence([
        Animated.delay(620),
        beat(-0.18, 150),
        beat(1, 290),
        Animated.delay(170),
        beat(0, 390),
        Animated.delay(3380),
      ]),
    );
    greeting.start();
    return () => greeting.stop();
  }, [active, animate, pressed, reduced, pose]);

  const artistLayer = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    width: 44,
    height: 44,
  };
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 44,
        height: 44,
        transform: [{ scale: pressed && !reduced ? 0.92 : 1 }],
      }}
    >
      <Animated.View
        style={[
          artistLayer,
          {
            transform: [
              {
                translateY: pose.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -2],
                }),
              },
              {
                rotate: pose.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "-8deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Face size={44} />
      </Animated.View>
      <Animated.View
        style={[
          artistLayer,
          {
            transformOrigin: "80% 80%",
            transform: [
              {
                translateY: pose.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: [0, 0, -3],
                }),
              },
              {
                rotate: pose.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: ["0deg", "-5deg", "13deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Mark kind="diy" size={44} />
      </Animated.View>
    </View>
  );
}

export function PinkSimba({
  size = 112,
  animate = true,
}: {
  size?: number;
  animate?: boolean;
}) {
  const reduced = useReducedMotion();
  const active = useScreenActive();
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    wave.setValue(0);
    if (!active || reduced || !animate) return;
    const beat = (toValue: number, duration: number) =>
      Animated.timing(wave, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    // A gentle nod every five seconds.
    const greeting = Animated.loop(
      Animated.sequence([
        Animated.delay(280),
        beat(1, 380),
        beat(0, 520),
        Animated.delay(3820),
      ]),
    );
    greeting.start();
    return () => greeting.stop();
  }, [active, reduced, animate, wave]);
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: size,
        height: size * 0.92,
        alignItems: "center",
        transform: [
          {
            translateY: wave.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -size * 0.025],
            }),
          },
          {
            rotate: wave.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "4deg"],
            }),
          },
        ],
      }}
    >
      <Face size={size * 0.92} />
    </Animated.View>
  );
}
