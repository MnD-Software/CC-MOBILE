import { LinearGradient } from "expo-linear-gradient";
import { NavbarSimba } from "@/features/account/NavbarSimba";
import { selectWalkingSimba, usePreferences } from "@/features/commerce/store";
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
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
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
import { useGlassSettings } from "@/design/GlassProvider";
import { selectionFeedback } from "@/native/haptics";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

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

// One glass layer behind the controls keeps the icons and moving pill sharp.
function BarGlass({
  blurTarget,
  docked,
  solid,
}: BarProps & { docked: boolean; solid: boolean }) {
  const { colors, isDark, highContrast } = useTheme();
  if (solid || highContrast)
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}
      />
    );
  // Keep the native material separate from the animated selection and labels.
  if (
    Platform.OS === "ios" &&
    isLiquidGlassAvailable() &&
    isGlassEffectAPIAvailable()
  )
    return (
      <GlassView
        pointerEvents="none"
        glassEffectStyle="regular"
        colorScheme={isDark ? "dark" : "light"}
        style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
      />
    );
  if (Platform.OS === "ios")
    return (
      <BlurView
        pointerEvents="none"
        intensity={78}
        tint={isDark ? "systemMaterialDark" : "systemMaterialLight"}
        style={StyleSheet.absoluteFill}
      />
    );
  const blur =
    Platform.OS !== "android" ||
    (Number(Platform.Version) >= 31 && !!blurTarget);
  const tint = !blur
    ? isDark
      ? "rgba(20,20,22,0.76)"
      : "rgba(255,255,255,0.72)"
    : isDark
      ? "rgba(18,18,20,0.29)"
      : "rgba(255,255,255,0.25)";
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
          intensity={36}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
    </View>
  );
}

function NavbarCompanion() {
  const enabled = usePreferences(selectWalkingSimba);
  return enabled ? <NavbarSimba /> : null;
}

export function FloatingTabBar() {
  const { customer, restoring } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark, highContrast } = useTheme();
  const { solid, blurTarget } = useGlassSettings();
  const translucent = !solid && !highContrast;
  const ios = Platform.OS === "ios";
  const android = Platform.OS === "android";
  // Give the moving chip its own colour so the page underneath the glass
  // cannot wash out the selected tab, even with Android blur turned off.
  const androidPill = isDark ? "#511432" : "#FFD5E9";
  const contrast =
    translucent && !ios
      ? {
          textShadowColor: isDark
            ? "rgba(0,0,0,0.88)"
            : "rgba(255,255,255,0.96)",
          textShadowOffset: { width: 0, height: 0 },
          textShadowRadius: 2,
        }
      : undefined;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const availableWidth = width - insets.left - insets.right;
  const margin = ios && availableWidth >= 375 ? 20 : 12;
  const bottom = ios
    ? Math.max(10, Math.round(insets.bottom * 0.65))
    : insets.bottom + 8;
  // A tall navigation inset needs a continuous surface behind the Android buttons.
  const docked = Platform.OS === "android" && insets.bottom >= 40;
  const reduceMotion = useReducedMotion();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [railWidth, setRailWidth] = useState(0);
  const highlightX = useRef(new Animated.Value(0)).current;
  const previousRailWidth = useRef(0);
  const dragStart = useRef(0);
  const currentX = useRef(0);
  const glideTarget = useRef<number | null>(null);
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
  const settle = useCallback(
    (position: number) => {
      // Navigation confirms the tap a render later. Don't restart a moving pill.
      if (glideTarget.current === position && !reduceMotion) return;
      glideTarget.current = position;
      highlightX.stopAnimation();
      lens.stopAnimation();
      if (reduceMotion) {
        currentX.current = position;
        highlightX.setValue(position);
        lens.setValue(0);
        return;
      }
      const distance =
        Math.abs(position - currentX.current) / Math.max(1, tabWidth + 2);
      const duration = Math.round(190 + Math.min(3, distance) * 22);
      currentX.current = position;
      const driver = {
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      };
      Animated.parallel([
        Animated.timing(highlightX, {
          ...driver,
          toValue: position,
          duration,
          easing: Easing.bezier(0.22, 0.72, 0.21, 1),
        }),
        Animated.sequence([
          Animated.timing(lens, {
            ...driver,
            toValue: Math.min(1, distance * 0.72),
            duration: Math.round(duration * 0.3),
            easing: Easing.out(Easing.quad),
          }),
          Animated.timing(lens, {
            ...driver,
            toValue: 0,
            duration: Math.round(duration * 0.7),
            easing: Easing.out(Easing.cubic),
          }),
        ]),
      ]).start();
    },
    [highlightX, lens, reduceMotion, tabWidth],
  );
  const navigateTo = (index: number) => {
    const destination = destinations[index];
    settle(index * (tabWidth + 2));
    if (activeIndex !== index || page !== destination.name) {
      router.navigate(
        destination.name === "index"
          ? "/(tabs)"
          : `/(tabs)/${destination.name}`,
      );
    }
    if (activeIndex !== index) void selectionFeedback();
  };
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      railWidth > 0 &&
      Math.abs(gesture.dx) > 6 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
    onPanResponderGrant: () => {
      dragging.current = true;
      glideTarget.current = null;
      lens.stopAnimation();
      dragStart.current = currentX.current;
      // Sample the actual pill position only when a finger interrupts a glide.
      highlightX.stopAnimation((position) => {
        if (dragging.current) dragStart.current = position;
      });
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
      dragging.current = false;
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
      navigateTo(index);
    },
    onPanResponderTerminate: () => {
      dragging.current = false;
      settle(Math.max(0, activeIndex) * (tabWidth + 2));
    },
  });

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
    if (reduceMotion || geometryChanged) {
      glideTarget.current = nextPosition;
      currentX.current = nextPosition;
      highlightX.stopAnimation();
      lens.stopAnimation();
      lens.setValue(0);
      highlightX.setValue(nextPosition);
      return;
    }
    settle(nextPosition);
  }, [
    activeIndex,
    highlightX,
    lens,
    railWidth,
    reduceMotion,
    settle,
    tabWidth,
  ]);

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
          bottom: docked ? 0 : bottom,
        },
        docked && {
          paddingBottom: insets.bottom,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
        },
      ]}
    >
      {docked && <BarGlass docked solid={solid} blurTarget={blurTarget} />}
      <View
        style={[
          !docked && styles.shadow,
          {
            width: Math.min(availableWidth - (docked ? 0 : margin * 2), 480),
          },
        ]}
      >
        {page !== "account" && !!customer && <NavbarCompanion />}
        <View
          style={[
            styles.dock,
            ios && { padding: 4, borderRadius: 32 },
            { borderColor: colors.border },
            translucent &&
              ios && {
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: isDark
                  ? "rgba(255,255,255,0.14)"
                  : "rgba(0,0,0,0.09)",
              },
            translucent &&
              !ios && {
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: isDark
                  ? "rgba(255,255,255,0.22)"
                  : "rgba(0,0,0,0.16)",
                borderTopColor: isDark
                  ? "rgba(255,255,255,0.39)"
                  : "rgba(255,255,255,0.95)",
              },
            docked && { borderRadius: 0, borderWidth: 0, paddingVertical: 4 },
          ]}
        >
          {!docked && (
            <BarGlass solid={solid} docked={false} blurTarget={blurTarget} />
          )}
          {translucent && !ios && !docked && (
            <LinearGradient
              pointerEvents="none"
              colors={[
                "rgba(255,255,255,0)",
                "rgba(255,255,255,0.88)",
                "rgba(255,255,255,0.08)",
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                position: "absolute",
                left: 26,
                right: 26,
                top: 0,
                height: 1,
              }}
            />
          )}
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
                          outputRange: [0.97, 1, 1.19],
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
                {ios ? (
                  <View
                    style={{
                      flex: 1,
                      borderRadius: 28,
                      backgroundColor: translucent
                        ? isDark
                          ? "rgba(0,0,0,0.52)"
                          : "rgba(22,19,24,0.09)"
                        : isDark
                          ? "#381F2C"
                          : "#FFEDF6",
                    }}
                  />
                ) : (
                  <LinearGradient
                    colors={
                      android
                        ? isDark
                          ? ["#61193E", androidPill]
                          : ["#FFE2EF", androidPill]
                        : translucent
                          ? isDark
                            ? [
                                "rgba(255,160,210,0.26)",
                                "rgba(241,32,144,0.15)",
                              ]
                            : [
                                "rgba(255,195,225,0.47)",
                                "rgba(241,36,141,0.14)",
                              ]
                          : isDark
                            ? ["#381F2C", "#381F2C"]
                            : ["#FFEDF6", "#FFEDF6"]
                    }
                    start={{ x: 0.35, y: 0 }}
                    end={{ x: 0.65, y: 1 }}
                    style={{
                      flex: 1,
                      borderRadius: 28,
                      backgroundColor: android ? androidPill : undefined,
                      overflow: "hidden",
                      borderWidth: translucent ? StyleSheet.hairlineWidth : 1,
                      borderColor: translucent
                        ? isDark
                          ? "rgba(255,187,222,0.28)"
                          : "rgba(177,0,98,0.15)"
                        : isDark
                          ? "#854363"
                          : "#F6B8D7",
                      borderTopColor: translucent
                        ? isDark
                          ? "rgba(255,215,236,0.52)"
                          : "#FFF6FB"
                        : undefined,
                    }}
                  />
                )}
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
                    ios && { minHeight: 53 },
                    android &&
                      focused &&
                      !railWidth && { backgroundColor: androidPill },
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
                          size={ios ? 25 : 22}
                          color={focused ? colors.brandStrong : colors.ink}
                          style={contrast}
                        />
                      </View>
                    )}
                    <Text
                      style={[
                        styles.label,
                        ios && { fontSize: 10.5, lineHeight: 13 },
                        { color: colors.ink },
                        contrast,
                        focused && styles.activeLabel,
                        isClub && styles.clubIdleLabel,
                        android && focused && { color: colors.brandStrong },
                        ios && { fontWeight: focused ? "700" : "600" },
                      ]}
                    >
                      {destination.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  position: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  shadow: {
    borderRadius: 34,
    shadowColor: "#000000",
    shadowOpacity: 0.11,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 9,
    elevation: 5,
  },
  dock: {
    padding: 5,
    borderRadius: 34,
    overflow: "hidden",
    borderCurve: "continuous",
    backgroundColor: "transparent",
    borderWidth: 1,
  },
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
    minHeight: 56,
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
