import { AppState, Platform } from "react-native";
import { env } from "@/config/env";
import { connectivityState } from "./connectivity";

// Start waking a sleeping API while the welcome artwork is on screen. This is
// not a heartbeat. No tokens, session refresh, UI state or recurring timers.
let lastAttempt = 0;
export function warmOnOpen() {
  if (Platform.OS === "web") return;
  let request: AbortController | undefined;
  function warm() {
    if (
      request ||
      Date.now() - lastAttempt < 15 * 60_000 ||
      connectivityState() === "offline"
    )
      return;
    lastAttempt = Date.now();
    const abort = new AbortController();
    request = abort;
    const deadline = setTimeout(() => abort.abort(), 45000);
    void fetch(env.apiUrl + "/health", {
      signal: abort.signal,
      credentials: "omit",
    })
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(deadline);
        request = undefined;
      });
  }
  if (!AppState.currentState || AppState.currentState === "active") warm();
  const subscription = AppState.addEventListener("change", (state) => {
    if (state === "active") warm();
    else if (state === "background") request?.abort();
  });
  return () => {
    subscription.remove();
    request?.abort();
  };
}
