import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

export type MotionAccessibilityPreference = {
  reduceMotion: boolean;
  isResolved: boolean;
};

const initial = { reduceMotion: true, isResolved: false };
let current = initial;
const listeners = new Set<() => void>();
let release: (() => void) | undefined;

// Low Power Mode is not an accessibility preference. The OS manages its
// frame rate while the app follows the user's actual Reduce Motion setting.
function observe() {
  let active = true;
  let receivedEvent = false;
  const publish = (reduceMotion: boolean) => {
    if (
      !active ||
      (current.isResolved && current.reduceMotion === reduceMotion)
    )
      return;
    current = { reduceMotion, isResolved: true };
    listeners.forEach((listener) => listener());
  };
  const motion = AccessibilityInfo.addEventListener(
    "reduceMotionChanged",
    (value) => {
      receivedEvent = true;
      publish(value);
    },
  );
  void AccessibilityInfo.isReduceMotionEnabled()
    .then((value) => {
      if (!receivedEvent) publish(value);
    })
    .catch(() => {
      if (!receivedEvent) publish(true);
    });
  return () => {
    active = false;
    motion.remove();
    current = initial;
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!release) release = observe();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      release?.();
      release = undefined;
    }
  };
}
export function useMotionAccessibilityPreference(): MotionAccessibilityPreference {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => initial,
  );
}
export function useReducedMotion() {
  return useMotionAccessibilityPreference().reduceMotion;
}
