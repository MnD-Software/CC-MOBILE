import { useEffect, useRef, useState } from "react";
import { Animated, AppState, Platform, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useMotionAccessibilityPreference } from "@/design";
import { beginOpening } from "./app-opening";

if (Platform.OS !== "web")
  SplashScreen.setOptions({ duration: 240, fade: true });

export { BrandSplash } from "./BrandSplashArtwork";
import { BrandSplash } from "./BrandSplashArtwork";

// Only a real background transition is a reopen. iOS also reports "inactive"
// while showing system sheets, which should leave the current screen alone.
export function BrandEntrance() {
  const [opening, setOpening] = useState(1);
  useEffect(() => {
    if (Platform.OS === "web") return;
    let background = AppState.currentState === "background";
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") background = true;
      if (state === "active" && background) {
        background = false;
        setOpening((n) => n + 1);
      }
    });
    return () => subscription.remove();
  }, []);
  return <Opening key={opening} />;
}

const SPLASH_MS = 4500;
const FADE_MS = 180;

function Opening() {
  const preference = useMotionAccessibilityPreference();
  const motion = useRef(preference);
  motion.current = preference;
  const [visible, setVisible] = useState(true);
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    const ready = beginOpening();
    const finish = () => {
      setVisible(false);
      ready();
    };
    let stillTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      if (!motion.current.isResolved || motion.current.reduceMotion) {
        stillTimer = setTimeout(finish, FADE_MS);
        return;
      }
      animation = Animated.timing(progress, {
        toValue: 1,
        duration: FADE_MS,
        isInteraction: false,
        useNativeDriver: Platform.OS !== "web",
      });
      animation.start(({ finished }) => {
        if (finished) finish();
      });
    }, SPLASH_MS - FADE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(stillTimer);
      animation?.stop();
    };
  }, [progress]);
  if (!visible) return null;
  return (
    <Animated.View
      accessibilityViewIsModal
      importantForAccessibility="yes"
      style={[
        StyleSheet.absoluteFill,
        {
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
