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

/** Capture the screen, never the dock itself, for Android's single live blur. */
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
