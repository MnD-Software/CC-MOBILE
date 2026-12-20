import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useMotionAccessibilityPreference } from "@/design";
import { useAuth } from "@/auth/AuthProvider";

if (Platform.OS !== "web")
  SplashScreen.setOptions({ duration: 240, fade: true });

export { BrandSplash } from "./BrandSplashArtwork";
import { BrandSplash } from "./BrandSplashArtwork";

/** Fade as soon as the session is ready. Slow connections use the recovery UI. */
export function BrandEntrance() {
  const { restoring } = useAuth();
  const preference = useMotionAccessibilityPreference();
  const [visible, setVisible] = useState(Platform.OS !== "web");
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible || restoring) return;
    if (!preference.isResolved || preference.reduceMotion) {
      setVisible(false);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 200,
      isInteraction: false,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) setVisible(false);
    });
    return () => animation.stop();
  }, [
    visible,
    restoring,
    preference.isResolved,
    preference.reduceMotion,
    progress,
  ]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 1200);
    return () => clearTimeout(timer);
  }, [visible]);
  if (!visible) return null;
  return (
    <Animated.View
      accessibilityViewIsModal
      importantForAccessibility="yes"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: "#21051E",
          zIndex: 100,
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
        },
      ]}
    >
      <Animated.View
        style={{
          flex: 1,
          transform: [
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.025],
              }),
            },
          ],
        }}
      >
        <BrandSplash />
      </Animated.View>
    </Animated.View>
  );
}
