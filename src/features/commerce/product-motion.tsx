import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  View,
  type GestureResponderEvent,
} from "react-native";
import { useReducedMotion } from "@/design/useReducedMotion";
import { LoadingImage } from "@/components/ui/LoadingImage";

const driver = { useNativeDriver: Platform.OS !== "web", isInteraction: false };
type Origin = { id: number; x: number; y: number; width: number; at: number };
let origin: Origin | undefined;
// Keep geometry out of URLs and persisted navigation. Ignore late image measurements.
export function rememberTile(id: number, x: number, y: number, width: number) {
  if (width > 0)
    origin = { id, x: x + width / 2, y: y + width / 2, width, at: Date.now() };
}
export function ProductPhotoMotion({
  id,
  width,
  height,
  top,
  children,
}: {
  id: number;
  width: number;
  height: number;
  top: number;
  children: ReactNode;
}) {
  const [start] = useState(() =>
    origin?.id === id && Date.now() - origin.at < 950 ? origin : undefined,
  );
  const reduced = useReducedMotion();
  const progress = useRef(
    new Animated.Value(start && !reduced ? 0 : 1),
  ).current;
  const ran = useRef(false);
  useEffect(() => {
    if (!start || ran.current || reduced || Date.now() - start.at > 950) {
      progress.setValue(1);
      return;
    }
    ran.current = true;
    if (origin === start) origin = undefined;
    progress.setValue(0);
    const enter = Animated.timing(progress, {
      ...driver,
      toValue: 1,
      duration: 220,
      easing: Easing.bezier(0.2, 0.78, 0.22, 1),
    });
    enter.start();
    return () => {
      enter.stop();
      progress.setValue(1);
    };
  }, [reduced, progress, start]);
  const move = (v: number, end = 0) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [v, end] });
  return (
    <Animated.View
      style={{
        width,
        height,
        transform:
          start && !reduced
            ? [
                {
                  translateX: move(
                    Math.max(
                      -width * 0.16,
                      Math.min(width * 0.16, (start.x - width / 2) * 0.3),
                    ),
                  ),
                },
                {
                  translateY: move(
                    Math.min(
                      height * 0.22,
                      Math.max(
                        -height * 0.22,
                        (start.y - top - height / 2) * 0.28,
                      ),
                    ),
                  ),
                },
                {
                  scale: move(
                    Math.max(0.78, Math.min(0.96, start.width / height)),
                    1,
                  ),
                },
              ]
            : [],
      }}
    >
      {children}
    </Animated.View>
  );
}
export function PriceMotion({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const previous = useRef(value);
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const changed = value !== previous.current;
    previous.current = value;
    if (!changed || reduced) return;
    scale.setValue(0.93);
    const pop = Animated.spring(scale, {
      ...driver,
      toValue: 1,
      stiffness: 310,
      damping: 21,
      mass: 0.65,
    });
    pop.start();
    return () => {
      pop.stop();
      scale.setValue(1);
    };
  }, [value, reduced, scale]);
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{ flexShrink: 1, transform: [{ scale }] }}
    >
      {children}
    </Animated.View>
  );
}

const clamp = (v: number, edge: number) => Math.min(edge, Math.max(-edge, v));
function distance(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  return b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}
export function ZoomPhoto({ src, alt }: { src: string; alt: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pan = useRef(new Animated.ValueXY()).current;
  const size = useRef({ width: 0, height: 0 });
  const current = useRef({ zoom: 1, x: 0, y: 0 });
  const reduced = useReducedMotion();
  const responder = useMemo(() => {
    let start = { ...current.current },
      initialDistance = 0;
    function update(zoom: number, x: number, y: number) {
      const z = Math.max(1, Math.min(4, zoom));
      current.current = {
        zoom: z,
        x: clamp(x, (size.current.width * (z - 1)) / 2),
        y: clamp(y, (size.current.height * (z - 1)) / 2),
      };
      scale.setValue(z);
      pan.setValue(current.current);
    }
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        g.numberActiveTouches > 1 ||
        (current.current.zoom > 1 && Math.hypot(g.dx, g.dy) > 4),
      onPanResponderGrant: (event) => {
        scale.stopAnimation();
        pan.stopAnimation();
        start = current.current;
        initialDistance = distance(event);
      },
      onPanResponderMove: (event, g) => {
        const d = distance(event);
        if (d && initialDistance) {
          update((start.zoom * d) / initialDistance, start.x, start.y);
        } else if (!d && !initialDistance)
          update(start.zoom, start.x + g.dx, start.y + g.dy);
      },
    });
  }, [pan, scale]);
  function toggle() {
    const zoom = current.current.zoom > 1 ? 1 : 2;
    current.current = { zoom, x: 0, y: 0 };
    pan.setValue({ x: 0, y: 0 });
    Animated.timing(scale, {
      ...driver,
      toValue: zoom,
      duration: reduced ? 0 : 175,
    }).start();
  }
  return (
    <View
      {...responder.panHandlers}
      onLayout={(e) => {
        size.current = e.nativeEvent.layout;
      }}
      style={{ flex: 1, overflow: "hidden" }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={alt || "Cake photo"}
        accessibilityHint="Tap to zoom in or out. Pinch to adjust."
        onPress={toggle}
        style={{ flex: 1 }}
      >
        <Animated.View
          style={{
            flex: 1,
            transform: [...pan.getTranslateTransform(), { scale }],
          }}
        >
          <LoadingImage
            source={{ uri: src }}
            allowDownscaling={false}
            enforceEarlyResizing={false}
            contentFit="contain"
            cachePolicy="memory-disk"
            style={{ flex: 1, width: "100%" }}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}
