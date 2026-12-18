import { CakeCityLoader } from "./CakeCityLoader";
import { useScreenActive } from "@/design/useScreenActive";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

type ShowLoader = (label: string) => () => void;
const LoadingContext = createContext<ShowLoader | null>(null);

/** One non-blocking overlay for the focused page, even when multiple queries start. */
export function LoadingLayer({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ label: string }[]>([]);
  const { colors } = useTheme();
  const show = useCallback<ShowLoader>((label) => {
    const request = { label };
    setPending((items) => [...items, request]);
    return () =>
      setPending((items) => items.filter((item) => item !== request));
  }, []);
  return (
    <LoadingContext.Provider value={show}>
      {children}
      {pending.length ? (
        <View
          testID="page-loading-layer"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { alignItems: "center", justifyContent: "center", zIndex: 100 },
          ]}
        >
          <View
            style={{
              width: 64,
              height: 64,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 32,
              backgroundColor: colors.glassStrong,
              shadowColor: "#38182E",
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.055,
              elevation: 3,
            }}
          >
            <CakeCityLoader
              size={44}
              accessibilityLabel={pending[pending.length - 1].label}
            />
          </View>
        </View>
      ) : null}
    </LoadingContext.Provider>
  );
}

export function LoadingBar({ label = "Loading" }: { label?: string }) {
  const active = useScreenActive();
  const show = useContext(LoadingContext);
  useEffect(() => {
    if (!active || !show) return;
    let release: (() => void) | undefined;
    const delay = setTimeout(() => {
      release = show(label);
    }, 140);
    return () => {
      clearTimeout(delay);
      release?.();
    };
  }, [active, show, label]);
  return active && !show ? (
    <CakeCityLoader size={44} accessibilityLabel={label} />
  ) : null;
}
