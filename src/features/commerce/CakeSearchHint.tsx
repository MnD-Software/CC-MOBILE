import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { CakeArtwork } from "@/components/ui/ReferenceArtwork";
import { Text } from "@/components/ui/Typography";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";
import { useTheme } from "@/theme/ThemeProvider";
import type { StoreProduct } from "./contracts";
import { cakeSearchIdeas } from "./home-catalogue";

export function CakeSearchHint({
  products,
  intervalMs = 2000,
}: {
  products: readonly StoreProduct[];
  intervalMs?: number;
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
    }, intervalMs);
    return () => {
      clearInterval(timer);
      phase.stopAnimation();
    };
  }, [active, reduce, ideas.length, phase, intervalMs]);
  const idea = ideas[index % ideas.length];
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
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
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
            flex: 1,
            color: colors.muted,
            fontSize: 14,
            lineHeight: 20,
            includeFontPadding: false,
            textAlign: "left",
          }}
        >
          Search{" "}
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {idea.name}
          </Text>
        </Text>
        {idea.image ? (
          <View
            key={idea.image}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              overflow: "hidden",
              backgroundColor: colors.surfaceRaised,
            }}
          >
            <CakeArtwork source={idea.image} fillFrame />
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
