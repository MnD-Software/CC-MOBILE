import { ConfettiBurst } from "@/components/ui/ConfettiBurst";
import { CELEBRATION_DURATION } from "@/components/ui/celebration-motion";
import { useConfettiLayer } from "@/components/ui/ConfettiLayer";
import { useEffect, useRef } from "react";
import { performHaptic } from "@/design/haptics";
import { Animated, Easing, Platform } from "react-native";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";

/** Mounted only after a server-verified payment, never by a payment-button tap. */
export function PaymentConfetti({ onComplete }: { onComplete: () => void }) {
  const { reduceMotion: reduce, isResolved } =
    useMotionAccessibilityPreference();
  const motion = useRef(new Animated.Value(0)).current;
  const register = useConfettiLayer();
  const acknowledged = useRef(false);
  useEffect(() => {
    if (acknowledged.current) return;
    acknowledged.current = true;
    void performHaptic("success");
  }, []);
  useEffect(() => {
    if (!isResolved || reduce || !register) return;
    return register(motion);
  }, [register, motion, isResolved, reduce]);
  useEffect(() => {
    if (!isResolved) return;
    if (reduce) {
      onComplete();
      return;
    }
    const animation = Animated.timing(motion, {
      toValue: 1,
      duration: CELEBRATION_DURATION,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished) onComplete();
    });
    return () => animation.stop();
  }, [reduce, isResolved, motion, onComplete]);
  if (!isResolved || reduce) return null;
  return register ? null : (
    <ConfettiBurst motion={motion} testID="payment-success-confetti" />
  );
}
