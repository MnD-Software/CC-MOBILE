import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { useDeviceTier } from "./device-tier";
import type { BlurViewProps } from "expo-blur";

type Target = Pick<BlurViewProps, "blurTarget">;
const GlassContext = createContext<Target & { solid: boolean }>({
  solid: true,
});

// One subscription for the navigation bar and every in-app message.
function useReducedTransparency() {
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
      .catch(() => {
        if (current) setSolid(true);
      });
    return () => {
      current = false;
      listener.remove();
    };
  }, []);
  return solid;
}

export function GlassProvider({
  blurTarget,
  children,
}: PropsWithChildren<Target>) {
  const solid = useReducedTransparency();
  const tier = useDeviceTier();
  // Fall back to the same translucent surface without recapturing a scrolling
  // screen for blur on Android devices with a low measured frame rate.
  const target =
    Platform.OS === "android" && tier === "lite" ? undefined : blurTarget;
  const settings = useMemo(
    () => ({ solid, blurTarget: target }),
    [solid, target],
  );
  return (
    <GlassContext.Provider value={settings}>{children}</GlassContext.Provider>
  );
}

export const useGlassSettings = () => useContext(GlassContext);
