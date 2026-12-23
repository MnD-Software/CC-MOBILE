import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { useMotionAccessibilityPreference } from "@/design";
import { beginOpening, currentOpening } from "./app-opening";

if (Platform.OS !== "web")
  SplashScreen.setOptions({ duration: 240, fade: true });

export { BrandSplash } from "./BrandSplashArtwork";
import { BrandSplash } from "./BrandSplashArtwork";
import { CakeCityLoader } from "./CakeCityLoader";

// The completed opening lives for this JS session, even if navigation remounts.
export function BrandEntrance({ hold = false }: { hold?: boolean } = {}) {
  return currentOpening() ? null : <Opening hold={hold} />;
}

const SPLASH_MS = 1250;
const FADE_MS = 180;

function Opening({ hold }: { hold: boolean }) {
  const waiting = useRef(hold);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    waiting.current = hold;
    if (!hold) release.current?.();
  }, [hold]);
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
    // Hold the original frame during session restoration. Never restart its timer
    // when auth resolves, and always release to recovery controls on a slow launch.
    let limit: ReturnType<typeof setTimeout> | undefined;
    const leave = () => {
      release.current = null;
      clearTimeout(limit);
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
    };
    const timer = setTimeout(() => {
      if (!waiting.current) {
        leave();
        return;
      }
      release.current = leave;
      limit = setTimeout(leave, 2250);
    }, SPLASH_MS - FADE_MS);
    return () => {
      release.current = null;
      clearTimeout(limit);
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
        {hold ? (
          <CakeCityLoader
            size={26}
            color="#FFFFFF"
            accessibilityLabel="Opening Cake City"
            style={{ position: "absolute", bottom: "5%" }}
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
