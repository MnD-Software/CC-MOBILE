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
const GlassContext = createContext<{ solid: boolean }>({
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

export function GlassProvider({ children }: PropsWithChildren) {
  const reduceTransparency = useReducedTransparency();
  const tier = useDeviceTier();
  const solid =
    Platform.OS === "android" || reduceTransparency || tier === "lite";
  const settings = useMemo(() => ({ solid }), [solid]);
  return (
    <GlassContext.Provider value={settings}>{children}</GlassContext.Provider>
  );
}

export const useGlassSettings = () => useContext(GlassContext);
