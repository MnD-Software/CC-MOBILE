import { Pressable } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GlassSurface } from "@/components/storefront/GlassSurface";
import { useTheme } from "@/theme/ThemeProvider";
import { performHaptic } from "@/design/haptics";

/** Round liquid-glass button that floats over the DIY stage. */
export function StageControl({
  icon,
  label,
  active = false,
  grouped = false,
  role = "switch",
  onPress,
  onPressIn,
  onPressOut,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  grouped?: boolean;
  role?: "switch" | "button";
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === "switch" ? { checked: active } : undefined}
      onPress={
        onPress
          ? () => {
              void performHaptic(
                role === "button" ? "press" : active ? "toggleOff" : "toggleOn",
              );
              onPress();
            }
          : undefined
      }
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={grouped ? 0 : 4}
      style={{
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <GlassSurface
        style={{
          width: grouped ? 29 : 36,
          height: grouped ? 29 : 36,
          borderRadius: grouped ? 15 : 18,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: grouped ? 0 : active ? 1.5 : 1,
          backgroundColor: grouped
            ? active
              ? colors.action
              : "transparent"
            : colors.surface,
          borderColor: active ? colors.brandStrong : colors.border,
          overflow: "hidden",
        }}
      >
        <Ionicons
          name={icon}
          size={grouped ? 16 : 18}
          color={
            active
              ? grouped
                ? colors.onAction
                : colors.brandStrong
              : colors.ink
          }
        />
      </GlassSurface>
    </Pressable>
  );
}
