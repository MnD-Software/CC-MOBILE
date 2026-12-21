import { useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform } from "react-native";
export type MotionAccessibilityPreference = {
  /** True when non-essential animation should be removed. */
  reduceMotion: boolean;
  /** False only while the native preference is being read for the first time. */
  isResolved: boolean;
};

const initial = { reduceMotion: true, isResolved: false };
let current = initial;
const listeners = new Set<() => void>();
let release: (() => void) | undefined;

// One native observer per setting, even on screens with dozens of buttons.
function observe() {
  let active = true,
    accessibility: boolean | undefined,
    saving = false;
  let motionEvent = false,
    powerEvent = false;
  const publish = () => {
    if (!active || accessibility === undefined) return;
    const reduceMotion = accessibility || saving;
    if (current.isResolved && current.reduceMotion === reduceMotion) return;
    current = { reduceMotion, isResolved: true };
    listeners.forEach((listener) => listener());
  };
  const motion = AccessibilityInfo.addEventListener(
    "reduceMotionChanged",
    (value) => {
      motionEvent = true;
      accessibility = value;
      publish();
    },
  );
  void AccessibilityInfo.isReduceMotionEnabled()
    .then((value) => {
      if (!motionEvent) {
        accessibility = value;
        publish();
      }
    })
    .catch(() => {
      if (!motionEvent) {
        accessibility = true;
        publish();
      }
    });
  let battery: { remove: () => void } | undefined;
  if (Platform.OS !== "web") {
    try {
      // Existing preview binaries may not have the battery module yet.
      const power = require("expo-battery") as typeof import("expo-battery");
      battery = power.addLowPowerModeListener(({ lowPowerMode }) => {
        powerEvent = true;
        saving = lowPowerMode;
        publish();
      });
      void power
        .isLowPowerModeEnabledAsync()
        .then((value) => {
          if (!powerEvent) {
            saving = value;
            publish();
          }
        })
        .catch(() => {});
    } catch {
      /* Accessibility settings still apply on older builds. */
    }
  }
  return () => {
    active = false;
    motion.remove();
    battery?.remove();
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
