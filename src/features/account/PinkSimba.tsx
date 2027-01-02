import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { costumes, paws } from "./simba-accessories";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { authArtwork } from "../auth/authArtwork";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

const head: number = require("../../../assets/simba-chef.png");
export const welcomePortraits = [head];

export function SimbaPortrait({ size }: { size: number }) {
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

function CostumedFace({
  size,
  kind,
}: {
  size: number;
  kind: keyof typeof costumes;
}) {
  const crop = kind === "care" ? 0 : Math.round((size * 94) / 448);
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{ width: size, height: size }}
    >
      <View
        style={{ overflow: "hidden", marginTop: crop, height: size - crop }}
      >
        <View style={{ marginTop: -crop }}>
          <SimbaPortrait size={size} />
        </View>
      </View>
      <Image
        source={costumes[kind]}
        accessible={false}
        transition={0}
        contentFit="contain"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: size,
          height: size,
        }}
      />
    </View>
  );
}

export function SimbaPaws({ size }: { size: number }) {
  return (
    <Image
      source={paws}
      accessible={false}
      transition={0}
      contentFit="contain"
      style={{ width: size, height: (size * 100) / 448 }}
    />
  );
}

const marks = {
  offline: "cloud-offline",
  party: "sparkles",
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
      {variant === "care" ? (
        <CostumedFace kind="care" size={size} />
      ) : (
        <SimbaPortrait size={size * 0.96} />
      )}
      {(variant === "offline" || variant === "party") && (
        <Mark kind={variant} size={size} />
      )}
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
    <CostumedFace size={size} kind={kind === "diy" ? "artist" : "rewards"} />
  );
}

export function PinkSimbaArtist() {
  return <CostumedFace kind="artist" size={44} />;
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
      <SimbaPortrait size={size * 0.92} />
    </Animated.View>
  );
}
