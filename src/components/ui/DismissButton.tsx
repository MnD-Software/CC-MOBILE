import Ionicons from "@expo/vector-icons/Ionicons";
import { Platform, Pressable, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

export const dismissTarget = Platform.OS === "android" ? 48 : 44;

export function DismissButton({
  label,
  hint,
  onPress,
  onAccent = false,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  onAccent?: boolean;
}) {
  const { colors, highContrast } = useTheme();
  const diameter = onAccent ? 26 : 30;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={{
        width: dismissTarget,
        height: dismissTarget,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {({ pressed }) => (
        <View
          style={{
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: onAccent
              ? highContrast
                ? "#FFFFFF"
                : "#FFFFFF50"
              : highContrast
                ? colors.ink
                : colors.border,
            backgroundColor: onAccent
              ? pressed
                ? "#FFFFFF38"
                : "#FFFFFF1F"
              : pressed
                ? colors.brandLight
                : colors.background,
            transform: [{ scale: pressed ? 0.92 : 1 }],
          }}
        >
          <Ionicons
            name="close"
            size={onAccent ? 16 : 18}
            color={
              onAccent ? "#FFFFFF" : pressed ? colors.brandStrong : colors.ink
            }
          />
        </View>
      )}
    </Pressable>
  );
}
