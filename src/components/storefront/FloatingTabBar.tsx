import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { LinearGradient } from "expo-linear-gradient";
import { NavbarSimba } from "@/features/account/NavbarSimba";
import { selectWalkingSimba, usePreferences } from "@/features/commerce/store";
import { FloatingGlass } from "@/components/ui/FloatingGlass";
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

const barRadius = Platform.OS === "ios" ? 32 : 33;

function NavbarCompanion() {
  const enabled = usePreferences(selectWalkingSimba);
  return enabled ? <NavbarSimba /> : null;
}

export function FloatingTabBar() {
  const { customer, restoring } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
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
  const navigateTo = (index: number, interrupted = false) => {
    const destination = destinations[index];
    if (interrupted || activeIndex !== index || page !== destination.name) {
      router.navigate(
        destination.name === "index"
          ? "/(tabs)"
          : `/(tabs)/${destination.name}`,
      );
    }
    if (activeIndex !== index) void selectionFeedback();
  };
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

  if (Platform.OS === "android")
    return (
      <AndroidNavigation
        activeIndex={activeIndex}
        navigateTo={navigateTo}
        companion={page !== "account" && !!customer}
      />
    );
  return (
    <FloatingRail
      activeIndex={activeIndex}
      navigateTo={navigateTo}
      companion={page !== "account" && !!customer}
    />
  );
}

type RailProps = {
  activeIndex: number;
  navigateTo: (index: number, interrupted?: boolean) => void;
  companion: boolean;
};

const materialIcons = [
  "home",
  "storefront",
  "card-giftcard",
  "receipt-long",
  "person",
] as const;

// Only load Jetpack Compose on Android. The native Material bar handles
// system insets, touch feedback, selection motion and TalkBack semantics.
function AndroidNavigation(props: RailProps) {
  if (!globalThis.expo?.getViewConfig?.("ExpoUI", "NavigationBarItemView")) {
    return <AndroidFallback {...props} />;
  }
  return <MaterialNavigation {...props} />;
}
// Use the same brand contrast on Compose and on older Android shells.
function androidPalette(
  colors: ReturnType<typeof useTheme>["colors"],
  highContrast: boolean,
) {
  return {
    selectedIndicatorColor: colors.action,
    selectedIconColor: colors.onAction,
    selectedTextColor: colors.brandStrong,
    unselectedIconColor: highContrast ? colors.ink : colors.muted,
    unselectedTextColor: highContrast ? colors.ink : colors.muted,
  };
}
function MaterialNavigation({ activeIndex, navigateTo, companion }: RailProps) {
  const {
    Host,
    NavigationBar,
    NavigationBarItem,
    Icon,
    Text: Label,
  } = require("@expo/ui/jetpack-compose") as typeof import("@expo/ui/jetpack-compose");
  const { colors, isDark, highContrast } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const pending = useRef<number | null>(null);
  useEffect(() => {
    pending.current = null;
  }, [activeIndex]);
  const images = [
    require("../../../assets/navigation/home.xml"),
    require("../../../assets/navigation/shop.xml"),
    require("../../../assets/navigation/club.xml"),
    require("../../../assets/navigation/orders.xml"),
    require("../../../assets/navigation/profile.xml"),
  ];
  const itemColors = androidPalette(colors, highContrast);
  return (
    <View
      style={[
        baseStyles.position,
        {
          bottom: 0,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      {companion && <NavbarCompanion />}
      <Host
        matchContents={{ vertical: true }}
        style={{ width: "100%", maxWidth: 600 }}
        colorScheme={isDark ? "dark" : "light"}
        seedColor={colors.brandStrong}
      >
        <NavigationBar containerColor={colors.surface} tonalElevation={0}>
          {destinations.map((item, index) => (
            <NavigationBarItem
              key={item.name}
              selected={index === activeIndex}
              alwaysShowLabel
              colors={
                item.name === "loyalty"
                  ? {
                      ...itemColors,
                      unselectedIconColor: colors.brandStrong,
                      unselectedTextColor: colors.brandStrong,
                    }
                  : itemColors
              }
              onClick={() => {
                const interrupted =
                  pending.current !== null && pending.current !== index;
                pending.current = index;
                navigateTo(index, interrupted);
              }}
            >
              <NavigationBarItem.Icon>
                <Icon source={images[index]} size={24} />
              </NavigationBarItem.Icon>
              <NavigationBarItem.Label>
                <Label
                  maxLines={1}
                  overflow="ellipsis"
                  style={{
                    fontSize: width < 360 || fontScale > 1.2 ? 11 : 12,
                    fontWeight:
                      index === activeIndex || item.name === "loyalty"
                        ? "700"
                        : "500",
                  }}
                >
                  {item.label}
                </Label>
              </NavigationBarItem.Label>
            </NavigationBarItem>
          ))}
        </NavigationBar>
      </Host>
    </View>
  );
}

function AndroidFallback({ activeIndex, navigateTo, companion }: RailProps) {
  const { colors, isDark, highContrast } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const available = width - insets.left - insets.right;
  const compact = available < 375 || height < 700;
  const palette = androidPalette(colors, highContrast);
  return (
    <View
      style={[
        baseStyles.position,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingBottom: insets.bottom,
          bottom: 0,
        },
      ]}
    >
      <View style={{ width: "100%", maxWidth: 600 }}>
        {companion && <NavbarCompanion />}
        <View style={{ flexDirection: "row" }}>
          {destinations.map((item, index) => {
            const selected = index === activeIndex;
            const tone =
              selected || item.name === "loyalty"
                ? colors.brandStrong
                : palette.unselectedTextColor;
            return (
              <Pressable
                key={item.name}
                accessibilityRole="tab"
                accessibilityLabel={
                  item.name === "loyalty" ? "Cake City Club" : item.label
                }
                accessibilityState={{ selected }}
                aria-selected={selected}
                onPress={() => navigateTo(index, true)}
                android_ripple={{
                  color: isDark ? "#FFFFFF24" : "#AB006018",
                  borderless: false,
                }}
                style={{
                  flex: 1,
                  minHeight: compact ? 72 : 80,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  paddingVertical: 5,
                }}
              >
                <View
                  style={{
                    width: compact ? 48 : 56,
                    maxWidth: "100%",
                    height: compact ? 28 : 32,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 18,
                    backgroundColor: selected
                      ? palette.selectedIndicatorColor
                      : "transparent",
                    borderWidth: highContrast && selected ? 1 : 0,
                    borderColor: colors.brandStrong,
                  }}
                >
                  <MaterialIcons
                    name={materialIcons[index]}
                    size={compact ? 22 : 24}
                    color={selected ? palette.selectedIconColor : tone}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  maxFontSizeMultiplier={available < 360 ? 1.25 : 1.4}
                  style={{
                    color: tone,
                    fontWeight:
                      selected || item.name === "loyalty" ? "700" : "500",
                    fontSize: compact || fontScale > 1.2 ? 11 : 12,
                    lineHeight: 16,
                    includeFontPadding: false,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function FloatingRail({ activeIndex, navigateTo: go, companion }: RailProps) {
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark, highContrast } = useTheme();
  const { solid } = useGlassSettings();
  const translucent = !solid && !highContrast;
  const ios = Platform.OS === "ios";
  const solidPill = isDark ? "#511432" : "#FFD5E9";
  const contrast = translucent
    ? {
        textShadowColor: isDark ? "rgba(0,0,0,0.88)" : "rgba(255,255,255,0.96)",
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 2,
      }
    : undefined;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const availableWidth = width - insets.left - insets.right;
  const compact = availableWidth < 375 || height < 700;
  const margin = ios && !compact ? 20 : 12;
  const bottom = ios
    ? Math.max(10, Math.round(insets.bottom * 0.65))
    : insets.bottom + 8;
  const reduceMotion = useReducedMotion();
  const [railWidth, setRailWidth] = useState(0);
  const highlightX = useRef(new Animated.Value(0)).current;
  const previousRailWidth = useRef(0);
  const dragStart = useRef(0);
  const currentX = useRef(0);
  const glideTarget = useRef<number | null>(null);
  const lens = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);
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
      const duration = Math.round(208 + Math.min(3, distance) * 12);
      const stretch = Math.min(1, 0.48 + distance * 0.3);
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
          easing: Easing.bezier(0.26, 0.62, 0.26, 1),
        }),
        // Sign controls deformation only. Stretch in flight, compress on
        // arrival and let the rim settle independently of the labels.
        Animated.sequence([
          Animated.timing(lens, {
            ...driver,
            toValue: stretch,
            duration: Math.round(duration * 0.36),
            easing: Easing.out(Easing.quad),
          }),
          Animated.timing(lens, {
            ...driver,
            toValue: -0.36 * stretch,
            duration: Math.round(duration * 0.64),
            easing: Easing.inOut(Easing.sin),
          }),
          Animated.timing(lens, {
            ...driver,
            toValue: 0.12 * stretch,
            duration: 78,
            easing: Easing.out(Easing.quad),
          }),
          Animated.timing(lens, {
            ...driver,
            toValue: 0,
            duration: 96,
            easing: Easing.out(Easing.cubic),
          }),
        ]),
      ]).start();
    },
    [highlightX, lens, reduceMotion, tabWidth],
  );
  const navigateTo = (index: number) => {
    const target = index * (tabWidth + 2);
    // A second tap can return to the source tab before the first route commits.
    const interrupted =
      glideTarget.current !== null && glideTarget.current !== target;
    settle(target);
    go(index, interrupted);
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

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.position,
        {
          left: insets.left,
          right: insets.right,
          bottom,
        },
      ]}
    >
      <View
        style={[
          !solid && styles.shadow,
          {
            width: Math.min(availableWidth - margin * 2, 480),
          },
        ]}
      >
        {companion && <NavbarCompanion />}
        <View
          style={[
            styles.dock,
            ios && { padding: 4 },
            { borderColor: colors.border },
            translucent && {
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: isDark
                ? "rgba(255,255,255,0.18)"
                : "rgba(27,18,26,0.12)",
            },
          ]}
        >
          <FloatingGlass solid={solid} radius={barRadius} />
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
                          inputRange: [-0.36, 0, 1],
                          outputRange: [0.916, 1, 1.235],
                          extrapolate: "clamp",
                        }),
                      },
                      {
                        scaleY: lens.interpolate({
                          inputRange: [-0.36, 0, 1],
                          outputRange: [1.066, 1, 0.875],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
                  },
                ]}
              >
                {/* Move a single translucent lens across the bar's native material.
                    The rim and reflection share the transform, with no second blur. */}
                <LinearGradient
                  colors={
                    !translucent
                      ? [solidPill, solidPill]
                      : isDark
                        ? ["#FFFFFF42", "#f6cadd13", "#200c211e", "#ffffff29"]
                        : ["#FFFFFFA8", "#ffe8f33b", "#9c88992c", "#ffffff80"]
                  }
                  locations={translucent ? [0, 0.29, 0.72, 1] : undefined}
                  start={{ x: 0.42, y: 0 }}
                  end={{ x: 0.58, y: 1 }}
                  style={{
                    flex: 1,
                    borderRadius: 28,
                    overflow: "hidden",
                    backgroundColor: !translucent
                      ? solidPill
                      : isDark
                        ? "rgba(10,4,14,0.12)"
                        : "rgba(255,238,247,0.10)",
                    borderWidth: translucent ? StyleSheet.hairlineWidth : 1,
                    borderColor: highContrast
                      ? colors.brandStrong
                      : isDark
                        ? "rgba(255,255,255,0.28)"
                        : "rgba(67,28,49,0.18)",
                    borderTopColor: translucent
                      ? isDark
                        ? "rgba(255,255,255,0.46)"
                        : "rgba(255,255,255,0.98)"
                      : undefined,
                  }}
                >
                  {translucent ? (
                    <>
                      <LinearGradient
                        colors={[
                          "rgba(255,255,255,0)",
                          isDark
                            ? "rgba(255,255,255,0.31)"
                            : "rgba(255,255,255,0.97)",
                          "rgba(255,255,255,0)",
                        ]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: "12%",
                          right: "12%",
                          height: 1,
                        }}
                      />
                      <LinearGradient
                        colors={[
                          "#FFFFFF00",
                          isDark ? "#FFFFFF69" : "#FFFFFFE0",
                          "#FFFFFF00",
                        ]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{
                          position: "absolute",
                          bottom: 1,
                          left: "24%",
                          right: "12%",
                          height: 1,
                        }}
                      />
                      <Animated.View
                        style={[
                          StyleSheet.absoluteFill,
                          {
                            opacity: lens.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, 1],
                              extrapolate: "clamp",
                            }),
                            transform: [
                              {
                                translateX: lens.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [
                                    -tabWidth * 0.7,
                                    tabWidth * 0.24,
                                  ],
                                }),
                              },
                            ],
                          },
                        ]}
                      >
                        <LinearGradient
                          colors={[
                            "rgba(255,255,255,0)",
                            isDark
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(255,255,255,0.52)",
                            "rgba(255,255,255,0)",
                          ]}
                          locations={[0.24, 0.48, 0.72]}
                          start={{ x: 0, y: 0.25 }}
                          end={{ x: 1, y: 0.75 }}
                          style={{ flex: 1 }}
                        />
                      </Animated.View>
                    </>
                  ) : null}
                </LinearGradient>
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
                    ios && { minHeight: compact ? 50 : 53 },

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
                          size={ios && !compact ? 25 : 22}
                          color={focused ? colors.brandStrong : colors.ink}
                          style={contrast}
                        />
                      </View>
                    )}
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      maxFontSizeMultiplier={1.3}
                      style={[
                        styles.label,
                        ios && { fontSize: 11, lineHeight: 14 },
                        { color: colors.ink },
                        contrast,
                        focused && styles.activeLabel,
                        isClub && styles.clubIdleLabel,
                        focused && { color: colors.brandStrong },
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
    borderCurve: "circular",
    borderRadius: barRadius,
    shadowColor: "#000000",
    shadowOpacity: 0.11,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 9,
    elevation: 5,
  },
  dock: {
    padding: 5,
    borderRadius: barRadius,
    overflow: "hidden",
    borderCurve: "circular",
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
    ...(Platform.OS === "ios" && {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: tokens.color.brand,
      shadowOpacity: 0.48,
      shadowRadius: 8,
    }),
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
