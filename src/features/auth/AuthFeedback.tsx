import { useEffect, useRef } from "react";
import { Animated, Platform } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "@/design/useReducedMotion";
import { Text } from "@/components/ui/Typography";

export function AuthFeedback({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const offset = useRef(new Animated.Value(reduced ? 0 : 5)).current;
  useEffect(() => {
    if (reduced) {
      offset.setValue(0);
      return;
    }
    const move = Animated.timing(offset, {
      toValue: 0,
      duration: 145,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    move.start();
    return () => move.stop();
  }, [offset, reduced]);
  const color = error ? colors.error : colors.success;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        gap: 6,
        alignItems: "flex-start",
        paddingVertical: 3,
        transform: [{ translateY: offset }],
      }}
    >
      <Ionicons
        name={error ? "alert-circle-outline" : "checkmark-circle"}
        color={color}
        size={17}
      />
      <Text
        style={{
          flex: 1,
          color,
          fontWeight: "600",
          fontSize: 13,
          lineHeight: 18,
        }}
      >
        {message}
      </Text>
    </Animated.View>
  );
}
