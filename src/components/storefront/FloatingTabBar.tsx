import { LinearGradient } from "expo-linear-gradient";
import { BlurView, type BlurViewProps } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { useAuth } from "@/auth/AuthProvider";
import { isStaffRole } from "@/auth/staff-routing";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Platform,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "@/design/useReducedMotion";
import { selectionFeedback } from "@/native/haptics";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { GlassSurface } from "./GlassSurface";

const destinations = [
  { name: "index", label: "Home", icon: "home-outline", active: "home" },
  { name: "shop", label: "Shop", icon: "grid-outline", active: "grid" },
  { name: "loyalty", label: "Club", icon: "ribbon-outline", active: "ribbon" },
  {
    name: "orders",
    label: "Orders",
    icon: "receipt-outline",
    active: "receipt",
  },
  {
    name: "account",
    label: "Profile",
    icon: "person-outline",
    active: "person",
  },
] as const;

type BarProps = Pick<BlurViewProps, "blurTarget">;
const liquidGlass =
  Platform.OS === "ios" &&
  isGlassEffectAPIAvailable() &&
  isLiquidGlassAvailable();

// Only the stationary background uses glass. Tab labels and the moving selection
// remain sharp, with a single layer even above Android's system navigation keys.
function BarGlass({ blurTarget, docked }: BarProps & { docked: boolean }) {
  const { colors, isDark, highContrast } = useTheme();
  const [solid, setSolid] = useState(Platform.OS === "ios");
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let current = true;
    const listener = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (next) => {
        current = false;
        setSolid(next);
      },
    );
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((value) => {
        if (current) setSolid(value);
      })
      .catch(() => undefined);
    return () => {
      current = false;
      listener.remove();
    };
  }, []);
  if (solid || highContrast)
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}
      />
    );
  const tint = isDark ? "rgba(29,29,32,0.70)" : "rgba(255,255,255,0.68)";
  if (liquidGlass)
    return (
      <GlassView
        pointerEvents="none"
        glassEffectStyle="clear"
        colorScheme={isDark ? "dark" : "light"}
        tintColor={tint}
        style={[StyleSheet.absoluteFill, { borderRadius: 34 }]}
      />
    );
  const blur =
    Platform.OS !== "android" ||
    (Number(Platform.Version) >= 31 && !!blurTarget);
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden", borderRadius: docked ? 0 : 34 },
      ]}
    >
      {blur && (
        <BlurView
          blurTarget={Platform.OS === "android" ? blurTarget : undefined}
          blurMethod="dimezisBlurViewSdk31Plus"
          intensity={22}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: blur ? tint : colors.glass },
        ]}
      />
    </View>
  );
}

export function FloatingTabBar({ blurTarget }: BarProps) {
  const { customer, restoring } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // A tall navigation inset needs a continuous surface behind the Android buttons.
  const docked = Platform.OS === "android" && insets.bottom >= 40;
  const reduceMotion = useReducedMotion();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [railWidth, setRailWidth] = useState(0);
  const highlightX = useRef(new Animated.Value(0)).current;
  const previousRailWidth = useRef(0);
  const dragStart = useRef(0);
  const currentX = useRef(0);
  const lens = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);
  const page = pathname.split("/")[1] || "index";
  const activeIndex = destinations.findIndex(
    (destination) =>
      destination.name ===
      ([
        "shop",
        "product",
        "cart",
        "search",
        "checkout",
        "custom",
        "celebration-builder",
        "offers",
        "favourites",
      ].includes(page)
        ? "shop"
        : ["order", "orders"].includes(page)
          ? "orders"
          : ["rewards", "loyalty"].includes(page)
            ? "loyalty"
            : ["index", "home", "for-you", "moments", "concierge"].includes(
                  page,
                )
              ? "index"
              : "account"),
  );
  const tabWidth = Math.max(
    0,
    (railWidth - 2 * (destinations.length - 1)) / destinations.length,
  );
  const settle = (position: number, velocity = 0) => {
    highlightX.stopAnimation();
    if (reduceMotion) {
      highlightX.setValue(position);
      return;
    }
    Animated.spring(highlightX, {
      toValue: position,
      velocity,
      stiffness: 310,
      damping: 24,
      mass: 0.82,
      overshootClamping: false,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };
  const releaseLens = () => {
    dragging.current = false;
    lens.stopAnimation();
    if (reduceMotion) {
      lens.setValue(0);
      return;
    }
    Animated.spring(lens, {
      toValue: 0,
      stiffness: 260,
      damping: 11,
      mass: 0.65,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };
  const navigateTo = (index: number, bounce = true) => {
    const destination = destinations[index];
    if (activeIndex !== index || page !== destination.name) {
      router.navigate(
        destination.name === "index"
          ? "/(tabs)"
          : `/(tabs)/${destination.name}`,
      );
    }
    if (activeIndex !== index) void selectionFeedback();
    if (bounce && !reduceMotion) {
      lens.stopAnimation();
      Animated.sequence([
        Animated.timing(lens, {
          toValue: 0.7,
          duration: 110,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.spring(lens, {
          toValue: 0,
          stiffness: 260,
          damping: 11,
          mass: 0.65,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();
    }
    settle(index * (tabWidth + 2));
  };
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      railWidth > 0 &&
      Math.abs(gesture.dx) > 6 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderGrant: () => {
      dragging.current = true;
      lens.stopAnimation();
      highlightX.stopAnimation();
      dragStart.current = currentX.current;
      Animated.timing(lens, {
        toValue: reduceMotion ? 0 : 1,
        duration: 130,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    },
    onPanResponderMove: (_, gesture) => {
      const position = Math.max(
        0,
        Math.min(
          (destinations.length - 1) * (tabWidth + 2),
          dragStart.current + gesture.dx,
        ),
      );
      currentX.current = position;
      highlightX.setValue(position);
    },
    onPanResponderRelease: (_, gesture) => {
      releaseLens();
      const step = Math.max(1, tabWidth + 2);
      // A short, bounded projection makes flicks responsive without skipping
      // several destinations when the finger lifts at high speed.
      const momentum = reduceMotion
        ? 0
        : Math.max(-step * 0.3, Math.min(step * 0.3, gesture.vx * 70));
      const index = Math.max(
        0,
        Math.min(
          destinations.length - 1,
          Math.round((dragStart.current + gesture.dx + momentum) / step),
        ),
      );
      navigateTo(index, false);
    },
    onPanResponderTerminate: () => {
      releaseLens();
      settle(Math.max(0, activeIndex) * (tabWidth + 2));
    },
  });

  useEffect(() => {
    const listener = highlightX.addListener(({ value }) => {
      currentX.current = value;
    });
    return () => highlightX.removeListener(listener);
  }, [highlightX]);

  useEffect(() => {
    if (reduceMotion) {
      lens.stopAnimation();
      lens.setValue(0);
    }
    return () => lens.stopAnimation();
  }, [lens, reduceMotion]);

  useEffect(() => {
    if (railWidth <= 0 || activeIndex < 0 || dragging.current) return;
    const nextPosition = activeIndex * (tabWidth + 2);
    const geometryChanged = previousRailWidth.current !== railWidth;
    previousRailWidth.current = railWidth;
    highlightX.stopAnimation();
    if (reduceMotion || geometryChanged) {
      highlightX.setValue(nextPosition);
      return;
    }
    const animation = Animated.spring(highlightX, {
      toValue: nextPosition,
      stiffness: 310,
      damping: 24,
      mass: 0.82,
      overshootClamping: false,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, highlightX, railWidth, reduceMotion, tabWidth]);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (
    restoring ||
    (isStaffRole(customer?.role) &&
      [
        "/workspace",
        "/loyalty-tools",
        "/commerce-operations",
        "/campaign-studio",
        "/command-center",
        "/corporate",
      ].includes(pathname)) ||
    keyboardVisible ||
    [
      "/sign-in",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/rider",
      "/rider-login",
      "/odoo-rider",
      "/kitchen",
      "/dispatch",
      "/splash-preview",
    ].includes(pathname)
  )
    return null;
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.position,
        {
          left: insets.left,
          right: insets.right,
          bottom: docked ? 0 : insets.bottom + 8,
        },
        docked && {
          paddingBottom: insets.bottom,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
        },
      ]}
    >
      {docked && <BarGlass docked blurTarget={blurTarget} />}
      <View
        style={[
          !docked && styles.shadow,
          {
            width: Math.min(
              width - insets.left - insets.right - (docked ? 0 : 24),
              480,
            ),
          },
        ]}
      >
        <GlassSurface
          style={[
            styles.dock,
            { backgroundColor: "transparent" },
            docked && { borderRadius: 0, borderWidth: 0, paddingVertical: 4 },
          ]}
        >
          {!docked && <BarGlass docked={false} blurTarget={blurTarget} />}
          <View
            {...swipe.panHandlers}
            onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)}
            style={styles.rail}
          >
            {railWidth > 0 && activeIndex >= 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.highlight,
                  {
                    width: tabWidth,
                    transform: [
                      { translateX: highlightX },
                      {
                        scaleX: lens.interpolate({
                          inputRange: [-0.25, 0, 1],
                          outputRange: [0.97, 1, 1.12],
                          extrapolate: "clamp",
                        }),
                      },
                      {
                        scaleY: lens.interpolate({
                          inputRange: [-0.25, 0, 1],
                          outputRange: [1.03, 1, 0.94],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View
                  style={{
                    flex: 1,
                    borderRadius: 28,
                    borderWidth: 1,
                    borderColor: isDark ? "#854363" : "#F6B8D7",
                    backgroundColor: isDark ? "#381F2C" : "#FFEDF6",
                  }}
                />
              </Animated.View>
            ) : null}
            {destinations.map((destination) => {
              const focused = activeIndex === destinations.indexOf(destination);
              const isClub = destination.name === "loyalty";
              return (
                <Pressable
                  key={destination.name}
                  accessibilityRole="tab"
                  accessibilityLabel={
                    isClub ? "Cake City Club" : destination.label
                  }
                  accessibilityState={{ selected: focused }}
                  aria-selected={focused}
                  onPress={() => navigateTo(destinations.indexOf(destination))}
                  style={({ pressed }) => [
                    styles.tab,
                    pressed && !reduceMotion && styles.pressed,
                  ]}
                >
                  <View style={styles.tabContent}>
                    {isClub ? (
                      <View style={styles.tabIcon}>
                        <View pointerEvents="none" style={styles.clubHalo} />
                        <LinearGradient
                          colors={["#CD4389", "#B00065", "#85074F"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.clubJewel}
                        >
                          <Ionicons name="ribbon" size={22} color="#FFFFFF" />
                        </LinearGradient>
                        <Ionicons
                          name="sparkles"
                          size={9}
                          color={colors.brandStrong}
                          style={styles.clubSparkle}
                        />
                      </View>
                    ) : (
                      <View style={styles.tabIcon}>
                        <Ionicons
                          name={focused ? destination.active : destination.icon}
                          size={22}
                          color={focused ? colors.brandStrong : colors.cocoa}
                        />
                      </View>
                    )}
                    <Text
                      style={[
                        styles.label,
                        focused && styles.activeLabel,
                        isClub && styles.clubIdleLabel,
                      ]}
                    >
                      {destination.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </GlassSurface>
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  position: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  shadow: {
    borderRadius: 34,
    shadowColor: "#526474",
    shadowOpacity: 0.09,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 8,
  },
  dock: { padding: 6, borderRadius: 34 },
  rail: { flexDirection: "row", gap: 2 },
  highlight: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 28,
  },
  tab: {
    flex: 1,
    minWidth: 44,
    minHeight: 58,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  tabContent: {
    alignSelf: "stretch",
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  tabIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  clubHalo: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(236,0,140,0.10)",
    shadowColor: tokens.color.brand,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  clubJewel: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.75)",
  },
  clubSparkle: { position: "absolute", right: -4, top: -2 },
  pressed: { transform: [{ scale: 0.96 }] },
  label: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
    color: tokens.color.cocoa,
  },
  clubIdleLabel: { color: tokens.color.brandStrong, fontWeight: "800" },
  activeLabel: { fontWeight: "800", color: tokens.color.brandStrong },
});
