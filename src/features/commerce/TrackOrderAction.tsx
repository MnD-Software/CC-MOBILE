import { useDeviceTier } from "@/design/device-tier";
import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { useMotionAccessibilityPreference } from "@/design/useReducedMotion";

export function TrackOrderAction({
  label,
  reference,
  active,
  onPress,
}: {
  label: string;
  reference: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { reduceMotion: reduce, isResolved } =
    useMotionAccessibilityPreference();
  const reduceMotion = useDeviceTier() === "lite" || reduce;
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    motion.setValue(0);
    if (!active || !isResolved || reduceMotion) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(motion, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
        Animated.timing(motion, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: Platform.OS !== "web",
          isInteraction: false,
        }),
        Animated.delay(2200),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [active, isResolved, reduceMotion, motion]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${reference}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: Platform.OS === "android" ? 48 : 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.action,
        backgroundColor: pressed ? colors.brandPressed : colors.action,
      })}
    >
      <View style={{ width: 24, alignItems: "center" }}>
        <Ionicons
          name={
            label === "Track order" ? "navigate-outline" : "receipt-outline"
          }
          size={17}
          color={colors.onAction}
        />
      </View>
      <Text
        style={{
          flex: 1,
          textAlign: "center",
          color: colors.onAction,
          fontSize: 13,
          fontWeight: "700",
        }}
      >
        {label}
      </Text>
      <Animated.View
        style={{
          width: 24,
          alignItems: "center",
          transform: [
            {
              translateX: motion.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 4],
              }),
            },
          ],
        }}
      >
        <Ionicons name="arrow-forward" size={20} color={colors.onAction} />
      </Animated.View>
    </Pressable>
  );
}
