import {
  createContext,
  useContext,
  useRef,
  type PropsWithChildren,
  type ReactNode,
  type RefObject,
} from "react";
import { Platform, View, type ViewInstance } from "react-native";
import { BlurTargetView } from "expo-blur";

const BackdropTarget = createContext<
  RefObject<ViewInstance | null> | undefined
>(undefined);
export const useGlassBackdropTarget = () => useContext(BackdropTarget);

/** Capture screen content below the Android navigation and update overlays. */
export function GlassBackdrop({
  children,
  overlay,
}: PropsWithChildren<{ overlay: ReactNode }>) {
  const target = useRef<ViewInstance | null>(null);
  const Target = Platform.OS === "android" ? BlurTargetView : View;
  return (
    <BackdropTarget.Provider value={target}>
      <Target ref={target} collapsable={false} style={{ flex: 1 }}>
        {children}
      </Target>
      {overlay}
    </BackdropTarget.Provider>
  );
}
