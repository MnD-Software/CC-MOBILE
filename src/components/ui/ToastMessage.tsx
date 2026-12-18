import { useEffect, useRef } from "react";
import { Animated, Platform, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MessageSurface } from "./MessageSurface";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "./Typography";

/** A touch-through status capsule, with no modal or dimming backdrop. */
export function ToastMessage({ message }: { message: string }) {
  const { colors } = useTheme();
  const android = Platform.OS === "android";
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    progress.setValue(reduced ? 1 : 0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 0 : 160,
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [message, progress, reduced]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        bottom: Math.max(insets.bottom + 88, 104),
        width: "87%",
        maxWidth: 380,
        alignSelf: "center",
        borderRadius: android ? 4 : 24,
        opacity: progress,
        elevation: android ? 3 : 0,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [10, 0],
            }),
          },
        ],
      }}
    >
      <MessageSurface
        style={{
          borderRadius: android ? 4 : 24,
          backgroundColor: android ? "#323232" : undefined,
          paddingHorizontal: 13,
          paddingVertical: 10,
          flexDirection: "row",
          gap: 9,
          alignItems: "center",
        }}
      >
        {Platform.OS === "ios" ? (
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 13,
              backgroundColor: colors.brandLight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name="notifications-outline"
              size={17}
              color={colors.brandStrong}
            />
          </View>
        ) : null}
        <Text
          style={{
            flex: 1,
            color: android ? "#FFFFFF" : colors.ink,
            fontSize: 14,
            lineHeight: 20,
            fontWeight: android ? "400" : "600",
            fontFamily: Platform.OS === "ios" ? "System" : undefined,
          }}
        >
          {message}
        </Text>
      </MessageSurface>
    </Animated.View>
  );
}
