import { type ComponentRef, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { PinkSimbaPortrait } from "@/features/account/PinkSimba";
import { useConnectivityState } from "@/platform/connectivity";
import { useReducedMotion } from "@/design/useReducedMotion";

// Bundled public photography only. No network requests or account data before sign-in.
const cakes = [
  ["Milky Caramel", require("../../assets/signature/milky-caramel.avif")],
  [
    "Strawberry Gateau",
    require("../../assets/signature/strawberry-gateau.avif"),
  ],
  ["Cone Truffle", require("../../assets/signature/cone-truffle.avif")],
  ["Passion", require("../../assets/signature/passion.avif")],
  [
    "Blueberry Delight",
    require("../../assets/signature/blueberry-delight.avif"),
  ],
  ["Butterscotch", require("../../assets/signature/butterscotch.avif")],
] as const;

export function RestoreGallery({
  waiting,
  paused,
  retry,
}: {
  waiting: boolean;
  paused: boolean;
  retry: () => void;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const offline = useConnectivityState() === "offline";
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const card = Math.max(
    1,
    Math.min(350, width - insets.left - insets.right - 48),
  );
  const photoHeight = Math.round(
    Math.min(card * 0.89, Math.max(174, height * 0.34)),
  );
  const title = offline
    ? "You're offline"
    : waiting
      ? "Reconnecting"
      : "Welcome back";
  const message = offline
    ? "We'll reconnect automatically when you're back online."
    : paused
      ? "Cake City is busy. We'll try again shortly."
      : waiting
        ? "We couldn't reach Cake City. We'll keep trying for you."
        : "We're opening your account. Swipe through our signature cakes while you wait.";
  const next = () => {
    const page = (index + 1) % cakes.length;
    rail.current?.scrollTo({
      x: page * card,
      animated: !reduceMotion && page !== 0,
    });
    setIndex(page);
  };
  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 18,
          paddingBottom: insets.bottom + 18,
          paddingLeft: insets.left + 24,
          paddingRight: insets.right + 24,
        },
      ]}
    >
      <Image
        source={require("../../assets/cake-city-logo.png")}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Cake City"
        transition={0}
      />
      <View style={{ width: card, gap: 12 }}>
        <View style={[styles.frame, { backgroundColor: colors.surfaceTint }]}>
          <ScrollView
            ref={rail}
            horizontal
            pagingEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            onLayout={() =>
              rail.current?.scrollTo({ x: index * card, animated: false })
            }
            onMomentumScrollEnd={({ nativeEvent }) =>
              setIndex(
                Math.max(
                  0,
                  Math.min(
                    cakes.length - 1,
                    Math.round(nativeEvent.contentOffset.x / card),
                  ),
                ),
              )
            }
          >
            {cakes.map(([name, source], i) => (
              <View
                key={name}
                style={{
                  width: card,
                  minHeight: photoHeight,
                  justifyContent: "flex-end",
                }}
                aria-hidden={index !== i}
              >
                <Image
                  source={source}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={0}
                  accessible={false}
                />
                <LinearGradient
                  colors={["transparent", "rgba(35,9,22,0.88)"]}
                  style={styles.caption}
                >
                  <Text style={styles.cakeName}>{name}</Text>
                </LinearGradient>
              </View>
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next signature cake"
            accessibilityHint="Browse photos without leaving this screen"
            onPress={next}
            style={({ pressed }) => [styles.next, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="arrow-forward" size={19} color="#631338" />
          </Pressable>
        </View>
        <View
          style={styles.dots}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {cakes.map(([name], i) => (
            <View
              key={name}
              style={[
                styles.dot,
                {
                  width: i === index ? 18 : 5,
                  backgroundColor:
                    i === index ? colors.brandStrong : colors.borderStrong,
                },
              ]}
            />
          ))}
        </View>
      </View>
      <View style={styles.status}>
        <PinkSimbaPortrait
          size={52}
          variant={offline ? "offline" : "default"}
        />
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.ink }]}
        >
          {title}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.muted }]}
        >
          {message}
        </Text>
      </View>
      <View style={styles.action}>
        {waiting && !paused ? (
          <Button
            size="lg"
            label="Try again"
            onPress={retry}
            style={{ minWidth: 156, borderRadius: 24 }}
          />
        ) : (
          <CakeCityLoader
            accessibilityLabel={
              paused ? "Waiting to retry" : "Opening Cake City"
            }
            size={28}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { width: "100%" },
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  logo: { width: 94, height: 66 },
  frame: { borderRadius: 24, overflow: "hidden" },
  caption: {
    paddingTop: 52,
    paddingBottom: 21,
    paddingLeft: 18,
    paddingRight: 72,
  },
  cakeName: {
    fontWeight: "700",
    fontSize: 19,
    lineHeight: 25,
    color: "#FFFFFF",
  },
  next: {
    position: "absolute",
    bottom: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFAFC",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  dot: { height: 5, borderRadius: 3 },
  status: { alignItems: "center", gap: 8 },
  title: {
    textAlign: "center",
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
  },
  message: { textAlign: "center", fontSize: 14, lineHeight: 21, maxWidth: 306 },
  action: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
