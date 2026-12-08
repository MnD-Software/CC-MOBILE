import { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import { useReducedMotion } from "./useReducedMotion";

/** Interruptible native transform feedback; it never holds up an action. */
export function usePressMotion(disabled = false) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    scale.stopAnimation();
    scale.setValue(1);
    return () => scale.stopAnimation();
  }, [disabled, reduced, scale]);
  return {
    scale,
    pressIn() {
      if (disabled || reduced) return;
      scale.stopAnimation();
      Animated.timing(scale, {
        toValue: 0.975,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    },
    pressOut() {
      if (disabled || reduced) return;
      scale.stopAnimation();
      Animated.spring(scale, {
        toValue: 1,
        stiffness: 360,
        damping: 26,
        mass: 0.7,
        overshootClamping: true,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    },
  };
}
