import { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Switch,
  View,
  type SwitchProps,
  type ViewProps,
} from "react-native";
import { useReducedMotion } from "@/design/useReducedMotion";
import { CakeCityLoader } from "./CakeCityLoader";

const driver = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
const ease = Easing.bezier(0.22, 0.72, 0.21, 1);

// Keep native switch semantics, platform gestures and the full touch target.
export function SquashSwitch(props: SwitchProps) {
  const reduce = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const last = useRef(props.value);
  useEffect(() => {
    const changed = last.current !== props.value;
    last.current = props.value;
    pulse.setValue(0);
    if (!changed || reduce) return;
    const animation = Animated.sequence([
      Animated.timing(pulse, {
        ...driver,
        toValue: 1,
        duration: 100,
        easing: Easing.out(Easing.quad),
      }),
      Animated.spring(pulse, {
        ...driver,
        toValue: 0,
        stiffness: 340,
        mass: 0.62,
        damping: 17,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [props.value, pulse, reduce]);
  return (
    <Animated.View
      style={{
        transform: [
          {
            scaleX: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1.07],
            }),
          },
          {
            scaleY: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.87],
            }),
          },
        ],
      }}
    >
      <Switch {...props} />
    </Animated.View>
  );
}

// Only the side insets change. Glyphs and the text cursor retain their size.
export function SearchSurface({
  expanded,
  style,
  ...props
}: ViewProps & { expanded: boolean }) {
  const reduce = useReducedMotion();
  const inset = useRef(new Animated.Value(expanded ? 0 : 7)).current;
  useEffect(() => {
    const toValue = expanded ? 0 : 7;
    if (reduce) {
      inset.setValue(toValue);
      return;
    }
    const animation = Animated.timing(inset, {
      toValue,
      duration: expanded ? 230 : 175,
      easing: ease,
      useNativeDriver: false,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [expanded, inset, reduce]);
  return (
    <Animated.View {...props} style={[style, { marginHorizontal: inset }]} />
  );
}

export function ButtonContent({
  pressed = false,
  loading,
  color,
  children,
}: {
  pressed?: boolean;
  loading: boolean;
  color: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const progress = useRef(new Animated.Value(loading ? 1 : 0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const previousLoading = useRef(loading);
  const scale = useRef(new Animated.Value(1)).current;
  const wasPressed = useRef(false);
  useEffect(() => {
    if (reduce || loading) {
      wasPressed.current = false;
      scale.setValue(1);
      return;
    }
    if (!pressed && !wasPressed.current) return;
    wasPressed.current = pressed;
    const response = pressed
      ? Animated.timing(scale, {
          ...driver,
          toValue: 0.957,
          duration: 100,
          easing: ease,
        })
      : Animated.spring(scale, {
          ...driver,
          toValue: 1,
          mass: 0.56,
          damping: 19,
          stiffness: 340,
        });
    response.start();
    return () => response.stop();
  }, [reduce, loading, pressed, scale]);
  useEffect(() => {
    const changed = previousLoading.current !== loading;
    previousLoading.current = loading;
    if (reduce || !changed) {
      progress.setValue(loading ? 1 : 0);
      return;
    }
    const transition = Animated.timing(progress, {
      ...driver,
      toValue: loading ? 1 : 0,
      duration: 160,
      easing: ease,
    });
    transition.start();
    return () => transition.stop();
  }, [loading, progress, reduce]);
  useEffect(() => {
    if (!loading || reduce) return;
    sweep.setValue(0);
    const loop = Animated.loop(
      Animated.timing(sweep, {
        ...driver,
        toValue: 1,
        duration: 1050,
        easing: Easing.inOut(Easing.sin),
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [loading, reduce, sweep]);
  return (
    <>
      <Animated.View
        style={[
          styles.content,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.65],
              outputRange: [1, 0],
              extrapolate: "clamp",
            }),
            transform: [
              { scaleX: scale },
              { scaleY: scale },
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0.84],
                }),
              },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
      {loading ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.center,
            { opacity: progress },
          ]}
        >
          {reduce ? (
            <CakeCityLoader color={color} size="small" />
          ) : (
            <Animated.View
              style={[styles.track, { transform: [{ scaleX: progress }] }]}
            >
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: color, opacity: 0.26 },
                ]}
              />
              <Animated.View
                style={{
                  backgroundColor: color,
                  height: 4,
                  width: 23,
                  borderRadius: 2,
                  transform: [
                    {
                      translateX: sweep.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-23, 64],
                      }),
                    },
                  ],
                }}
              />
            </Animated.View>
          )}
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    flexShrink: 1,
    minWidth: 0,
  },
  center: { alignItems: "center", justifyContent: "center" },
  track: {
    height: 4,
    width: 64,
    maxWidth: "80%",
    overflow: "hidden",
    borderRadius: 2,
  },
});
