import { useEffect, useRef, useState } from "react";
import {
  ScrollView,
  type ScrollViewInstance,
  Platform,
  Pressable,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "./Typography";
import { useTheme } from "@/theme/ThemeProvider";

const ROW = 48;
export function NumberWheel({
  minimum,
  maximum,
  value,
  onChange,
  label,
  disabled = false,
  formatValue,
}: {
  minimum: number;
  maximum: number;
  value: number;
  onChange: (value: number) => void;
  label: string;
  disabled?: boolean;
  formatValue?: (value: number) => string;
}) {
  const { colors } = useTheme();
  const list = useRef<ScrollViewInstance>(null);
  const count = Math.max(0, maximum - minimum + 1);
  const current = Math.min(maximum, Math.max(minimum, value));
  // A small window of rows keeps the wheel inside scrollable sheets lightweight.
  const [centre, setCentre] = useState(current - minimum);
  const first = Math.max(0, Math.min(centre, count - 1) - 12);
  const end = Math.min(count, first + 25);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready)
      list.current?.scrollTo({
        y: (current - minimum) * ROW,
        animated: false,
      });
  }, [minimum, maximum, ready]);
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settling.current), []);
  function settle(offset: number) {
    clearTimeout(settling.current);
    if (disabled) return;
    const index = Math.max(0, Math.min(count - 1, Math.round(offset / ROW)));
    if (count) onChange(minimum + index);
    if (Math.abs(offset - index * ROW) > 1) {
      list.current?.scrollTo({ y: index * ROW, animated: false });
    }
  }
  function choose(next: number) {
    clearTimeout(settling.current);
    const safe = Math.max(minimum, Math.min(maximum, next));
    onChange(safe);
    list.current?.scrollTo({
      y: (safe - minimum) * ROW,
      animated: true,
    });
  }
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
      }}
    >
      {([-1] as const).map((direction) => (
        <Pressable
          key={direction}
          accessibilityRole="button"
          accessibilityLabel={`${direction < 0 ? "Decrease" : "Increase"} ${label}`}
          disabled={
            disabled ||
            (direction < 0 ? current <= minimum : current >= maximum)
          }
          onPress={() => choose(current + direction)}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            backgroundColor: colors.surfaceRaised,
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <Ionicons
            name={direction < 0 ? "remove" : "add"}
            size={22}
            color={colors.brandStrong}
          />
        </Pressable>
      ))}
      <View
        style={{
          width: 140,
          flexShrink: 1,
          height: ROW * 3,
          overflow: "hidden",
          borderRadius: 24,
          backgroundColor: colors.surfaceRaised,
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: ROW,
            height: ROW,
            left: 6,
            right: 6,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.brandLight,
          }}
        />
        <ScrollView
          ref={list}
          nestedScrollEnabled
          scrollEnabled={!disabled}
          showsVerticalScrollIndicator={false}
          snapToInterval={ROW}
          decelerationRate="fast"
          contentContainerStyle={{ paddingVertical: ROW }}
          scrollEventThrottle={16}
          onLayout={() => {
            setReady(true);
            list.current?.scrollTo({
              y: (current - minimum) * ROW,
              animated: false,
            });
          }}
          onScroll={(event) => {
            const offset = event.nativeEvent.contentOffset.y;
            setCentre(Math.max(0, Math.round(offset / ROW)));
            if (Platform.OS === "web") {
              clearTimeout(settling.current);
              settling.current = setTimeout(() => settle(offset), 120);
            }
          }}
          onScrollEndDrag={(event) => {
            const offset = event.nativeEvent.contentOffset.y;
            clearTimeout(settling.current);
            settling.current = setTimeout(() => settle(offset), 120);
          }}
          onMomentumScrollBegin={() => clearTimeout(settling.current)}
          onMomentumScrollEnd={(event) =>
            settle(event.nativeEvent.contentOffset.y)
          }
        >
          <View style={{ height: first * ROW }} />
          {Array.from(
            { length: end - first },
            (_, i) => minimum + first + i,
          ).map((item) => (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: current === item, disabled }}
              accessibilityLabel={`${formatValue?.(item) ?? item} ${label}`}
              disabled={disabled}
              onPress={() => choose(item)}
              style={{
                height: ROW,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: current === item ? colors.ink : colors.muted,
                  fontSize: formatValue
                    ? current === item
                      ? 21
                      : 16
                    : current === item
                      ? 30
                      : 20,
                  fontWeight: current === item ? "800" : "500",
                }}
              >
                {formatValue?.(item) ?? item}
              </Text>
            </Pressable>
          ))}
          <View style={{ height: (count - end) * ROW }} />
        </ScrollView>
      </View>
      {([1] as const).map((direction) => (
        <Pressable
          key={direction}
          accessibilityRole="button"
          accessibilityLabel={`${direction < 0 ? "Decrease" : "Increase"} ${label}`}
          disabled={
            disabled ||
            (direction < 0 ? current <= minimum : current >= maximum)
          }
          onPress={() => choose(current + direction)}
          style={{
            minWidth: 44,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 22,
            backgroundColor: colors.surfaceRaised,
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <Ionicons
            name={direction < 0 ? "remove" : "add"}
            size={22}
            color={colors.brandStrong}
          />
        </Pressable>
      ))}
    </View>
  );
}
