import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Platform } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useReducedMotion } from "@/design/useReducedMotion";

/** Polling stays quiet; only a deliberate refresh animates this existing icon. */
export function OrderRefreshButton({
  refresh,
  refreshing,
  tint = "#FFFFFF",
  background = "rgba(255,255,255,0.10)",
}: {
  tint?: string;
  background?: string;
  refresh: () => Promise<unknown> | void;
  refreshing: boolean;
}) {
  const reduced = useReducedMotion();
  const [manual, setManual] = useState(false);
  const turn = useRef(new Animated.Value(0)).current;
  const flight = useRef(false);
  const alive = useRef(true);
  const spin = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      spin.current?.stop();
    };
  }, []);
  // Let even a cached response finish its turn. Stopping mid-turn and resetting
  // to zero made a fast response look like the arrow was spinning backwards.
  function rotate() {
    if (reduced || spin.current || !alive.current) return;
    turn.setValue(0);
    spin.current = Animated.timing(turn, {
      toValue: 1,
      duration: 640,
      easing: Easing.bezier(0.33, 0.12, 0.67, 0.88),
      useNativeDriver: true,
      isInteraction: false,
    });
    spin.current.start(({ finished }) => {
      spin.current = null;
      if (finished && flight.current) rotate();
    });
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Refresh order tracking"
      accessibilityState={{ busy: manual, disabled: refreshing || manual }}
      disabled={refreshing || manual}
      android_ripple={
        Platform.OS === "android"
          ? { color: "rgba(255,255,255,.18)", radius: 22 }
          : undefined
      }
      hitSlop={4}
      onPress={() => {
        if (flight.current || refreshing) return;
        flight.current = true;
        setManual(true);
        rotate();
        void Promise.resolve()
          .then(refresh)
          .catch(() => undefined)
          .finally(() => {
            flight.current = false;
            if (alive.current) setManual(false);
          });
      }}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 22,
        backgroundColor: pressed ? "rgba(255,255,255,.20)" : background,
        transform: pressed && !reduced ? [{ scale: 0.96 }] : undefined,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Animated.View
        style={{
          opacity: manual && reduced ? 0.65 : 1,
          transform: [
            {
              rotate: turn.interpolate({
                inputRange: [0, 1],
                outputRange: ["0deg", "360deg"],
              }),
            },
          ],
        }}
      >
        <Ionicons name="refresh-outline" size={23} color={tint} />
      </Animated.View>
    </Pressable>
  );
}
