import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useAppOpening } from "./app-opening";

/** The native screen and the app shell must agree, including during launch. */
export function useSystemStatusBarStyle(): "light" | "dark" {
  const { isDark } = useTheme();
  const launchFinished = useAppOpening() !== 0;
  const path = usePathname();
  return !launchFinished || path === "/splash-preview" || isDark
    ? "light"
    : "dark";
}

export function SystemStatusBar() {
  const style = useSystemStatusBarStyle();
  const path = usePathname();
  useEffect(() => {
    // iOS reads the visible view controller's style on navigation and resume.
    // Only Android needs an imperative restore after returning to the app.
    if (Platform.OS !== "android") return;
    const apply = () => StatusBar.setStyle(style, false);
    const frame = requestAnimationFrame(apply);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") apply();
    });
    return () => {
      cancelAnimationFrame(frame);
      subscription.remove();
    };
  }, [path, style]);
  return <StatusBar style={style} hidden={false} animated={false} />;
}
