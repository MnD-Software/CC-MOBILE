import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";
import { useTheme } from "@/theme/ThemeProvider";
import type { StoreProduct } from "./contracts";
import { cakeSearchIdeas } from "./home-catalogue";

export function CakeSearchHint({
  products,
}: {
  products: readonly StoreProduct[];
}) {
  const { colors } = useTheme();
  const active = useScreenActive();
  const reduce = useReducedMotion();
  const ideas = useMemo(() => cakeSearchIdeas(products), [products]);
  const [index, setIndex] = useState(0);
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    phase.setValue(0);
    if (!active || reduce || ideas.length < 2) return;
    const transition = (toValue: number, duration: number) =>
      Animated.timing(phase, {
        toValue,
        duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      });
    const timer = setInterval(() => {
      transition(-1, 115).start(({ finished }) => {
        if (!finished) return;
        setIndex((current) => (current + 1) % ideas.length);
        phase.setValue(1);
        transition(0, 190).start();
      });
    }, 2000);
    return () => {
      clearInterval(timer);
      phase.stopAnimation();
    };
  }, [active, reduce, ideas.length, phase]);
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { justifyContent: "center", overflow: "hidden", paddingRight: 6 },
      ]}
    >
      <Animated.View
        style={{
          opacity: phase.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [0, 1, 0],
          }),
          transform: [{ translateY: Animated.multiply(phase, 7) }],
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.88}
          style={{
            color: colors.muted,
            fontSize: 14,
            lineHeight: 20,
            includeFontPadding: false,
            textAlign: "left",
          }}
        >
          Search{" "}
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {ideas[index % ideas.length]}
          </Text>
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
