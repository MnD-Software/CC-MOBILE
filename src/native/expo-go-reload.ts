import { isRunningInExpoGo, reloadAppAsync } from "expo";
import { DevSettings, Platform } from "react-native";

const RELOAD_GUARD = Symbol.for("cakecity.expo-go-reload");
type GuardedReload = typeof DevSettings.reload & { [RELOAD_GUARD]?: true };

/**
 * Temporary development safeguard for Expo's iOS reload lifecycle issue:
 * https://github.com/expo/expo/issues/52146
 * Expo Go's kernel reload recreates its module registry. RN's in-place reload
 * can reuse a dead registry, reporting missing Constants/Asset on the next boot.
 * This cannot repair a runtime that has already failed before the app loaded.
 */
export function installExpoGoReloadGuard(): boolean {
  if (
    !__DEV__ ||
    Platform.OS !== "ios" ||
    !isRunningInExpoGo() ||
    typeof reloadAppAsync !== "function" ||
    typeof DevSettings?.reload !== "function"
  )
    return false;

  if ((DevSettings.reload as GuardedReload)[RELOAD_GUARD]) return true;
  let reloading = false;
  const guarded: GuardedReload = () => {
    if (reloading) return;
    reloading = true;
    void Promise.resolve()
      .then(() => reloadAppAsync("CakeCity Expo Go refresh"))
      .catch(() => {
        reloading = false;
        // Do not fall back to the in-place reload that caused the failure.
        console.warn("Expo Go could not reload. Close and reopen Expo Go.");
      });
  };
  guarded[RELOAD_GUARD] = true;
  try {
    DevSettings.reload = guarded;
    return true;
  } catch {
    // A future runtime may make this method read-only; keep its behaviour.
    return false;
  }
}
