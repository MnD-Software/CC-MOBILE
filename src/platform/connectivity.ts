import { useSyncExternalStore } from "react";

export type ConnectivityState = "unknown" | "online" | "offline";

let state: ConnectivityState = "unknown";
let nativeState: ConnectivityState = "unknown";
const listeners = new Set<() => void>();

function publish(next: ConnectivityState) {
  if (state === next) return;
  state = next;
  for (const listener of listeners) listener();
}

/**
 * Network state combines the OS connection signal with actual app requests.
 * It never performs a polling heartbeat merely to declare the network healthy.
 */
export function reportNetworkSuccess() {
  // A response supersedes an older offline observation, even after sleep.
  nativeState = "online";
  publish("online");
}

export function reportNetworkFailure() {
  // A failed request alone cannot distinguish a slow service from a lost
  // connection. Wait for NetInfo, including during its initial "unknown" state.
  if (nativeState === "offline") publish("offline");
}

/** Native platform observers can publish a connection state without coupling API code to a native module. */
export function reportConnectivitySignal(next: ConnectivityState) {
  nativeState = next;
  publish(next);
}

export function connectivityState() {
  return state;
}

export function subscribeToConnectivity(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useConnectivityState() {
  return useSyncExternalStore(
    subscribeToConnectivity,
    connectivityState,
    () => "unknown",
  );
}
