import { tokens } from "@/theme/tokens";
import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, usePathname } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useDeviceTier } from "@/design/device-tier";
import { useScreenActive } from "@/design/useScreenActive";
import { Text } from "@/components/ui/Typography";

/** A shared, labelled studio shortcut: always legible, gently breathing neon. */
export function NeonDiyShortcut({ compact = false }: { compact?: boolean }) {
  const { customer } = useAuth();
  const path = usePathname();
  const active = useScreenActive();
  const tier = useDeviceTier();
  const reduced =
    useReducedMotion() || Platform.OS === "android" || tier === "lite";
  const glow = useRef(new Animated.Value(0)).current;
  const visible = customer?.role === "customer";
  useEffect(() => {
    glow.setValue(0);
    if (!visible || !active || reduced) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 2400,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: 2400,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [visible, active, reduced, glow]);
  if (!visible) return null;
  const inStudio = path === "/custom" || path.endsWith("/custom");
  return (
    <Pressable
      testID="header-diy-shortcut"
      accessibilityRole="button"
      accessibilityLabel={
        inStudio ? "DIY cake studio, current page" : "Open DIY cake studio"
      }
      accessibilityHint="Design your cake in 3D"
      accessibilityState={{ selected: inStudio }}
      onPress={() => {
        if (!inStudio) router.navigate("/custom");
      }}
      android_ripple={{ color: "#ffffff44", foreground: true }}
      style={({ pressed }) => [
        styles.button,
        compact && { width: 44 },
        Platform.OS === "android" && {
          height: 48,
          overflow: "hidden",
          borderRadius: 16,
        },
        pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
      ]}
    >
      {Platform.OS === "android" ? (
        <View
          style={[
            styles.face,
            { backgroundColor: tokens.color.brand, borderRadius: 12 },
            compact && { width: 42 },
          ]}
        >
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
            style={styles.label}
          >
            DIY
          </Text>
        </View>
      ) : (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.halo,
              {
                opacity: glow.interpolate({
                  inputRange: [0, 1],
                  outputRange:
                    Platform.OS === "ios" ? [0.18, 0.34] : [0.09, 0.17],
                }),
              },
            ]}
          />
          <LinearGradient
            colors={tokens.gradient.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.face, compact && { width: 42 }]}
          >
            <LinearGradient
              colors={["rgba(255,255,255,0.12)", "rgba(255,255,255,0)"]}
              style={styles.glass}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sheen,
                {
                  transform: [
                    {
                      translateX: glow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-64, 64],
                      }),
                    },
                    { rotate: "-20deg" },
                  ],
                },
              ]}
            />
            {!compact && (
              <Ionicons
                name="sparkles"
                size={11}
                color={tokens.color.surfaceTint}
              />
            )}
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              style={styles.label}
            >
              DIY
            </Text>
          </LinearGradient>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 60,
    height: 44,
    flexShrink: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  halo: {
    position: "absolute",
    top: 7,
    bottom: 7,
    left: 3,
    right: 3,
    borderRadius: 16,
    backgroundColor: tokens.color.brand,
    shadowColor: tokens.color.brand,
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    ...(Platform.OS === "ios" && {
      left: 1,
      right: 1,
      shadowRadius: 7,
      shadowOpacity: 0.56,
    }),
    elevation: 2,
  },
  face: {
    width: 58,
    height: 32,
    borderRadius: 16,
    borderWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 3,
    overflow: "hidden",
  },
  glass: {
    position: "absolute",
    left: 1,
    right: 1,
    top: 1,
    height: 15,
    borderRadius: 13,
  },
  sheen: {
    position: "absolute",
    width: 13,
    height: 70,
    top: -15,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  label: {
    color: tokens.color.white,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.35,
  },
});
