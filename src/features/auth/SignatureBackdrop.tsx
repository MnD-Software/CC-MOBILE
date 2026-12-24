import { Image } from "expo-image";
import { authArtwork } from "./authArtwork";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";
import { useTheme } from "@/theme/ThemeProvider";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Bundled from the Signature collection. Account access never waits for the shop API.
export const photos = {
  login: [
    require("../../../assets/signature/milky-caramel.avif"),
    require("../../../assets/signature/cone-truffle.avif"),
    require("../../../assets/signature/strawberry-gateau.avif"),
    require("../../../assets/signature/butterscotch.avif"),
    require("../../../assets/signature/chocolate-chip.avif"),
    require("../../../assets/signature/passion.avif"),
    require("../../../assets/signature/mocha.avif"),
    require("../../../assets/signature/simple-strawberry.avif"),
  ],
  register: [
    require("../../../assets/signature/blueberry-delight.avif"),
    require("../../../assets/signature/fresh-fruit.avif"),
    require("../../../assets/signature/milk-chocolate.avif"),
  ],
};

export function SignatureBackdrop({
  mode,
  artVersion,
}: {
  mode: keyof typeof photos;
  artVersion?: number;
}) {
  const { width, height } = useWindowDimensions();
  const { isDark } = useTheme();
  const login = mode === "login";
  const insets = useSafeAreaInsets();
  const side = Math.min(230, Math.max(116, width * (login ? 0.31 : 0.395)));
  const base = isDark ? "#1C151B" : mode === "login" ? "#FFF4F8" : "#F1FAFC";
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: base, alignItems: "center", overflow: "hidden" },
      ]}
    >
      <CakeCollage
        pictures={photos[mode]}
        artVersion={artVersion}
        width={width}
        height={height}
        side={side}
      />
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={[
          isDark ? "#1C151B77" : "#FFFFFF15",
          base + "C4",
          base + "C4",
          isDark ? "#1C151B77" : "#FFFFFF55",
        ]}
        locations={login ? [0.035, 0.27, 0.62, 1] : [0, 0.24, 0.79, 1]}
      />
      {insets.top > 0 && (
        <LinearGradient
          colors={[base + "F5", base + "E6", base + "00"]}
          locations={[0, 0.62, 1]}
          style={{
            position: "absolute",
            top: 0,
            width: "100%",
            height: insets.top + 30,
          }}
        />
      )}
    </View>
  );
}

// Overscan the rotated grid so tall phones and shorter code-login forms
// always reveal photography directly behind the edges of the cards.
const CakeCollage = memo(function CakeCollage({
  pictures,
  width,
  height,
  side,
}: {
  artVersion?: number;
  pictures: readonly number[];
  width: number;
  height: number;
  side: number;
}) {
  const gap = 5;
  const pitch = side + gap;
  const active = useScreenActive();
  const reduced = useReducedMotion();
  const drift = useRef(new Animated.Value(0)).current;
  // Advance exactly one repeated strip at constant speed. Unlike a rocking
  // animation this has no stationary turnaround and the loop seam is invisible.
  const repeat = Math.min(3, pictures.length);
  const travel = (pitch * repeat) / 2;
  // The rows travel along the tilted grid, so their spacing stays constant.
  const tilt = 9;
  const skew = Math.sin((tilt * Math.PI) / 180);
  const columns = Math.ceil((width + height * skew + 2 * travel + gap) / pitch);
  const rows = Math.ceil((height + width * skew + gap) / pitch);
  useEffect(() => {
    if (!active || reduced) {
      drift.setValue(0);
      return;
    }
    // A previously interrupted native animation may have finished at 1.
    drift.setValue(0);
    const animation = Animated.loop(
      Animated.timing(drift, {
        toValue: 1,
        duration: Math.round(((2 * travel) / 19) * 1000),
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [active, reduced, drift, travel]);
  const forward = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [-travel, travel],
  });
  const reverse = Animated.multiply(forward, -1);
  return (
    <View
      style={{
        position: "absolute",
        top: (height - (rows * pitch - gap)) / 2,
        width: columns * pitch - gap,
        gap,
        transform: [{ rotate: `-${tilt}deg` }],
      }}
    >
      {Array.from({ length: rows }, (_, row) => (
        <Animated.View
          key={row}
          style={{
            flexDirection: "row",
            gap,
            transform: [{ translateX: row % 2 ? reverse : forward }],
          }}
        >
          {Array.from({ length: columns }, (_, col) => (
            <Image
              key={col}
              source={authArtwork(
                pictures[(row * 5 + (col % repeat)) % pictures.length],
              )}
              priority={row < 2 ? "high" : "normal"}
              cachePolicy="memory"
              accessible={false}
              contentFit="cover"
              transition={0}
              style={{ width: side, height: side, borderRadius: 16 }}
            />
          ))}
        </Animated.View>
      ))}
    </View>
  );
});
