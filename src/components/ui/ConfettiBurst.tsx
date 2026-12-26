import { memo, useEffect, useRef, useState } from "react";
import { Animated, AppState, StyleSheet, View } from "react-native";
import { CompactConfettiBurst } from "./CompactConfettiBurst";
import { ConfettiCanvas } from "./ConfettiCanvas";
import { confettiCanvasHtml } from "./confetti-canvas";

// Avoid generating the full shower on app launch or for compact celebrations.
let cachedHtml: string | undefined;
let giftHtml: string | undefined;
function fullScreenHtml(gift: boolean) {
  if (gift) return (giftHtml ??= confettiCanvasHtml(true));
  return (cachedHtml ??= confettiCanvasHtml());
}

/** A short burst on a single transparent surface. */
export const ConfettiBurst = memo(function ConfettiBurst({
  motion,
  testID,
  compact = false,
  gift = false,
}: {
  motion: Animated.Value;
  testID: string;
  compact?: boolean;
  gift?: boolean;
}) {
  const current = useRef(0);
  const [active, setActive] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const token = motion.addListener(({ value }) => {
      current.current = value;
    });
    const subscription = AppState.addEventListener("change", (state) => {
      setActive(state === "active");
    });
    return () => {
      motion.removeListener(token);
      subscription.remove();
    };
  }, [motion]);
  if (!active) return null;
  if (compact) return <CompactConfettiBurst motion={motion} testID={testID} />;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, { overflow: "hidden", zIndex: 100 }]}
    >
      <ConfettiCanvas
        html={fullScreenHtml(gift)}
        progress={() => current.current}
      />
    </View>
  );
});
