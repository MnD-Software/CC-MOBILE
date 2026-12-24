import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { AppState } from "react-native";
import {
  connectivityState,
  reportConnectivitySignal,
  subscribeToConnectivity,
  type ConnectivityState,
} from "./connectivity";

let nativeUnsubscribe: (() => void) | null = null;
let observationCount = 0;
const disconnectDelay = 2500;

function stateFromNativeNetwork(network: NetInfoState): ConnectivityState {
  // `isInternetReachable` can be null while Android/iOS is evaluating a route.
  // Preserve the useful connection signal instead of briefly showing offline.
  if (network.isConnected === false || network.isInternetReachable === false) {
    return "offline";
  }
  return network.isConnected === true ? "online" : "unknown";
}

/**
 * App-shell-only observer. The commerce/API core stays importable in tests and
 * background tooling without loading a React Native native module.
 */
export function observeNativeConnectivity() {
  observationCount += 1;
  if (!nativeUnsubscribe) {
    let active =
      AppState.currentState == null || AppState.currentState === "active";
    let timer: ReturnType<typeof setTimeout> | undefined;
    let generation = 0;

    function cancelPending() {
      generation++;
      clearTimeout(timer);
      timer = undefined;
    }

    function receive(network: NetInfoState) {
      if (!active) return;
      const next = stateFromNativeNetwork(network);
      if (next !== "offline") {
        cancelPending();
        if (next === "online" || connectivityState() === "offline")
          reportConnectivitySignal(next);
        return;
      }
      if (timer !== undefined || connectivityState() === "offline") return;
      // A locked phone can drop its Wi-Fi route briefly. Confirm the loss
      // once the radio has had time to reconnect. Refresh also emits events.
      reportConnectivitySignal("unknown");
      const pending = ++generation;
      timer = setTimeout(async () => {
        try {
          const fresh = await NetInfo.refresh();
          if (active && pending === generation)
            reportConnectivitySignal(stateFromNativeNetwork(fresh));
        } catch {
          // Failure to read the OS status is not proof of a lost connection.
        } finally {
          if (pending === generation) timer = undefined;
        }
      }, disconnectDelay);
    }
    const stopSuccess = subscribeToConnectivity(() => {
      if (connectivityState() === "online") cancelPending();
    });
    const stopNetwork = NetInfo.addEventListener(receive);
    const lifecycle = AppState.addEventListener("change", (state) => {
      const foreground = state === "active";
      if (active === foreground) return;
      active = foreground;
      cancelPending();
      if (!active) {
        reportConnectivitySignal("unknown");
        return;
      }
      // iOS may have missed network events while suspended. Discard a late
      // read if a more recent connection event or successful request won.
      const wake = generation;
      void NetInfo.refresh()
        .then((fresh) => {
          if (active && wake === generation) receive(fresh);
        })
        .catch(() => {});
    });
    nativeUnsubscribe = () => {
      active = false;
      cancelPending();
      lifecycle.remove();
      stopNetwork();
      stopSuccess();
    };
  }

  return () => {
    observationCount = Math.max(0, observationCount - 1);
    if (observationCount === 0 && nativeUnsubscribe) {
      nativeUnsubscribe();
      nativeUnsubscribe = null;
    }
  };
}
