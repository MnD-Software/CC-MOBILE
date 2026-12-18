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
  const added =
    /^(?:cake and selected extras )?added to (?:your )?bag[.!]?$/i.test(
      message.trim(),
    );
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
        bottom: Math.max(insets.bottom + (added ? 174 : 88), 104),
        width: added ? undefined : "87%",
        maxWidth: added ? "90%" : 380,
        zIndex: 3000,
        alignSelf: "center",
        borderRadius: added ? 20 : android ? 4 : 24,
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
          borderRadius: added ? 20 : android ? 4 : 24,
          ...(added
            ? {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
              }
            : android
              ? { backgroundColor: "#323232", borderWidth: 0 }
              : {}),
          paddingHorizontal: 13,
          paddingVertical: added ? 8 : 10,
          flexDirection: "row",
          gap: added ? 6 : 9,
          alignItems: "center",
        }}
      >
        {added ? (
          <Ionicons name="checkmark-circle" size={19} color={colors.success} />
        ) : Platform.OS === "ios" ? (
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
            flex: added ? undefined : 1,
            flexShrink: 1,
            color: !added && android ? "#FFFFFF" : colors.ink,
            fontSize: added ? 13 : 14,
            lineHeight: 20,
            fontWeight: !added && android ? "400" : "600",
            fontFamily: Platform.OS === "ios" ? "System" : undefined,
          }}
        >
          {added ? "Added to bag" : message}
        </Text>
      </MessageSurface>
    </Animated.View>
  );
}
