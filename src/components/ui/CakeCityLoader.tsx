import { useEffect, useRef } from "react";
import { Animated, AppState, Easing, View, type ViewProps } from "react-native";
import { useReducedMotion } from "@/design/useReducedMotion";

// Two opposing pairs sweep into a tight circle and open out again.
const frames = Array.from({ length: 33 }, (_, i) => i / 32);
const pulse = frames.map((t) => (1 - Math.cos(t * 4 * Math.PI)) / 2);
const turns = frames.map(
  (t) => 360 * t - 18 * Math.sin(t * 4 * Math.PI) + "deg",
);

export function CakeCityLoader({
  color,
  size = "small",
  style,
  accessibilityLabel = "Loading Cake City",
  ...props
}: ViewProps & { color?: string; size?: "small" | "large" | number }) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const dimension =
    typeof size === "number" ? size : size === "large" ? 44 : 24;
  const diameter = dimension * 0.25;
  const light =
    color?.toLowerCase() === "#ffffff" || color?.toLowerCase() === "#fff";
  const pink = light ? "#FFD4EB" : "#DF147C";
  const blue = light ? "#AEE7FF" : "#2086D9";
  const rotation = progress.interpolate({
    inputRange: frames,
    outputRange: turns,
  });
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    function update(state: string | null | undefined) {
      animation?.stop();
      progress.setValue(0);
      if (reduced || state !== "active") return;
      animation = Animated.loop(
        Animated.timing(progress, {
          toValue: 1,
          duration: 1580,
          easing: Easing.linear,
          useNativeDriver: true,
          isInteraction: false,
        }),
      );
      animation.start();
    }
    update(AppState.currentState);
    const subscription = AppState.addEventListener("change", update);
    return () => {
      subscription.remove();
      animation?.stop();
    };
  }, [reduced, progress]);
  return (
    <View
      {...props}
      testID="cake-city-loader"
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }}
      style={[
        {
          width: dimension,
          height: dimension,
          alignSelf: "center",
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Animated.View
        style={{
          width: dimension,
          height: dimension,
          transform: [
            {
              rotate: rotation,
            },
          ],
        }}
      >
        {[pink, blue, pink, blue].map((paint, i) => {
          const x = [0, 1, 0, -1][i],
            y = [-1, 0, 1, 0][i];
          const radius = dimension * 0.345;
          const distance = (direction: number) =>
            progress.interpolate({
              inputRange: frames,
              outputRange: pulse.map(
                (n) => (1 - 0.53 * n) * radius * direction,
              ),
            });
          return (
            <Animated.View
              key={i}
              style={{
                position: "absolute",
                left: (dimension - diameter) / 2,
                top: (dimension - diameter) / 2,
                width: diameter,
                height: diameter,
                borderRadius: diameter / 2,
                backgroundColor: paint,
                transform: [
                  { translateX: distance(x) },
                  { translateY: distance(y) },
                  {
                    scale: progress.interpolate({
                      inputRange: frames,
                      outputRange: pulse.map((n) => 1 - 0.19 * n),
                    }),
                  },
                ],
              }}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}
