import Ionicons from "@expo/vector-icons/Ionicons";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";
import { useTheme } from "@/theme/ThemeProvider";
import { searchHeight } from "./search-styles";
import { Text } from "./Typography";

// Web keeps vertical scrolling native while the tabs handle horizontal drags.
// React Native's generated ViewStyle omits this browser-only CSS property.
const panY: ViewStyle & { touchAction: "pan-y" } = { touchAction: "pan-y" };
export const swipeSurfaceStyle = Platform.OS === "web" ? panY : undefined;

/** Page swipes bubble up after nested horizontal controls have had first choice. */
export function TabSwipeArea({
  index,
  count,
  enabled = true,
  onChange,
  children,
  gap = 12,
}: {
  index: number;
  count: number;
  enabled?: boolean;
  onChange: (index: number) => void;
  children: ReactNode;
  gap?: number;
}) {
  const canMove = (dx: number, dy: number) =>
    enabled &&
    Math.abs(dx) > Math.abs(dy) * 1.8 &&
    (dx < 0 ? index < count - 1 : index > 0);
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      g.numberActiveTouches === 1 &&
      g.x0 > 24 &&
      Math.abs(g.dx) > 14 &&
      canMove(g.dx, g.dy),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) >= 44 && canMove(g.dx, g.dy))
        onChange(index + (g.dx < 0 ? 1 : -1));
    },
  });
  return (
    <View {...swipe.panHandlers} style={{ gap }}>
      {children}
    </View>
  );
}

/** Equal-width tabs share a single moving highlight. The inset is visual only. */
export function TabRail({
  index,
  count,
  onSlide,
  vivid = false,
  children,
  style,
  ...props
}: ViewProps & {
  index: number;
  count: number;
  onSlide?: (index: number) => void;
  vivid?: boolean;
  children: ReactNode;
}) {
  const { colors, isDark, highContrast } = useTheme();
  const { isResolved, reduceMotion } = useMotionAccessibilityPreference();
  const [width, setWidth] = useState(0);
  const position = useRef(new Animated.Value(index)).current;
  const settle = useCallback(
    (target: number) => {
      position.stopAnimation();
      if (!isResolved || reduceMotion) {
        position.setValue(target);
        return;
      }
      const slide = Animated.timing(position, {
        toValue: target,
        duration: 190,
        easing: Easing.bezier(0.22, 0.72, 0.21, 1),
        useNativeDriver: Platform.OS !== "web",
        isInteraction: false,
      });
      slide.start();
    },
    [position, isResolved, reduceMotion],
  );
  useEffect(() => {
    settle(index);
    return () => position.stopAnimation();
  }, [position, index, settle]);
  const cell = count > 0 ? width / count : 0;
  const tinted = vivid || !!onSlide;
  const bound = (value: number) => Math.max(0, Math.min(count - 1, value));
  // Capture horizontal drags only, leaving taps and vertical page scrolls alone.
  const drag =
    onSlide && count > 1 && cell > 0 && index >= 0 && index < count
      ? PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_, g) =>
            g.numberActiveTouches === 1 &&
            Math.abs(g.dx) > 7 &&
            Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
          onPanResponderGrant: () => position.stopAnimation(),
          onPanResponderMove: (_, g) => {
            if (isResolved && !reduceMotion)
              position.setValue(bound(index + g.dx / cell));
          },
          onPanResponderRelease: (_, g) => {
            const distance = Math.abs(g.dx);
            const commit =
              distance >= Math.min(40, cell * 0.35) ||
              (distance >= 12 && Math.abs(g.vx) > 0.45);
            const steps = Math.max(1, Math.round(distance / cell));
            const next = commit
              ? bound(index + Math.sign(g.dx) * steps)
              : index;
            if (next === index) settle(index);
            else onSlide(next);
          },
          onPanResponderTerminate: () => settle(index),
        })
      : null;
  return (
    <View
      {...props}
      {...drag?.panHandlers}
      accessibilityRole={props.accessibilityRole ?? "tablist"}
      style={[
        styles.rail,
        {
          backgroundColor: tinted ? colors.brandLight : colors.surfaceRaised,
          borderColor: tinted ? colors.brandStrong + "38" : colors.border,
        },
        onSlide && swipeSurfaceStyle,
        style,
      ]}
    >
      {count > 0 && index >= 0 && index < count && (
        <View
          pointerEvents="none"
          collapsable={false}
          style={StyleSheet.absoluteFill}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          <Animated.View
            style={{
              width: `${100 / count}%`,
              position: "absolute",
              top: 0,
              bottom: 0,
              // The selected tab needs its colour before Android reports layout.
              left: width ? 0 : `${(100 * index) / count}%`,
              transform: [{ translateX: Animated.multiply(position, cell) }],
            }}
          >
            <View
              style={[
                styles.pill,
                Platform.OS === "ios" &&
                  !highContrast && {
                    shadowColor: tinted ? colors.brand : "#21131B",
                    shadowRadius: tinted ? 4 : 2,
                    shadowOpacity: tinted ? 0.2 : 0.13,
                    borderTopColor: isDark
                      ? "rgba(255,255,255,0.2)"
                      : "rgba(255,255,255,0.84)",
                  },
                {
                  backgroundColor: vivid
                    ? colors.action
                    : onSlide
                      ? isDark
                        ? "#65153D"
                        : "#FFCAE3"
                      : isDark
                        ? "rgba(0,0,0,0.48)"
                        : colors.surface,
                  borderColor: tinted
                    ? colors.brandStrong + "63"
                    : isDark
                      ? "rgba(255,255,255,0.09)"
                      : "rgba(43,15,30,0.07)",
                },
              ]}
            />
          </Animated.View>
        </View>
      )}
      {children}
    </View>
  );
}

type Item<T extends string> = {
  id: T;
  label: string;
  accessibilityLabel?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  activeIcon?: keyof typeof Ionicons.glyphMap;
};

export function CompactTabs<T extends string>({
  label,
  items,
  value,
  onChange,
  slide = false,
  vivid = Platform.OS === "android",
  disabled = false,
}: {
  label: string;
  items: readonly Item<T>[];
  value: T;
  onChange: (value: T) => void;
  slide?: boolean;
  vivid?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <TabRail
      accessibilityLabel={label}
      vivid={vivid}
      count={items.length}
      onSlide={
        slide && !disabled ? (index) => onChange(items[index].id) : undefined
      }
      index={items.findIndex((item) => item.id === value)}
    >
      {items.map((item) => {
        const selected = item.id === value;
        const ink = selected
          ? vivid
            ? colors.onAction
            : colors.brandStrong
          : colors.ink;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityLabel={item.accessibilityLabel ?? item.label}
            accessibilityState={{ selected, disabled }}
            aria-selected={selected}
            disabled={disabled}
            onPress={() => onChange(item.id)}
            style={({ pressed }) => [styles.tab, pressed && { opacity: 0.68 }]}
          >
            {item.icon && (
              <Ionicons
                name={selected ? (item.activeIcon ?? item.icon) : item.icon}
                size={17}
                color={ink}
              />
            )}
            <Text
              style={{
                flexShrink: 1,
                textAlign: "center",
                color: ink,
                fontSize: items.length > 3 ? 12 : 13,
                fontWeight: selected
                  ? "700"
                  : Platform.OS === "ios"
                    ? "600"
                    : "500",
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </TabRail>
  );
}

const styles = StyleSheet.create({
  rail: {
    flexDirection: "row",
    minHeight: searchHeight,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pill: {
    position: "absolute",
    top: 3,
    bottom: 3,
    left: 3,
    right: 3,
    borderRadius: 30,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#210E18",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: searchHeight,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
});
