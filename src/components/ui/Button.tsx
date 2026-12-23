import { ButtonContent } from "./InteractionMotion";
import {
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { tokens } from "@/theme/tokens";
import { useTheme } from "@/theme/ThemeProvider";

type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "success";
type Size = "sm" | "md" | "lg";

type Props = PressableProps & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  label: string;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

const variantStyles: Record<
  Variant,
  { bg: string; border?: string; text: string }
> = {
  primary: {
    bg: tokens.color.brandStrong,
    border: tokens.color.brandStrong,
    text: tokens.color.white,
  },
  secondary: {
    bg: tokens.color.surface,
    border: tokens.color.border,
    text: tokens.color.ink,
  },
  outline: {
    bg: "transparent",
    border: tokens.color.brandStrong,
    text: tokens.color.brandStrong,
  },
  ghost: { bg: "transparent", text: tokens.color.brandStrong },
  success: { bg: tokens.color.successLight, text: tokens.color.success },
  danger: {
    bg: tokens.color.error,
    border: tokens.color.error,
    text: tokens.color.white,
  },
};

const sizeStyles: Record<
  Size,
  { height: number; fontSize: number; paddingH: number }
> = {
  sm: { height: 36, fontSize: 12, paddingH: 11 },
  md: { height: 40, fontSize: 13, paddingH: 14 },
  lg: { height: 44, fontSize: 14, paddingH: 16 },
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  label,
  icon,
  disabled,
  style,
  accessibilityLabel,
  accessibilityState,
  hitSlop,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const { colors, isDark, highContrast } = useTheme();
  const baseVariant = variantStyles[variant];
  const v =
    variant === "primary"
      ? { bg: colors.action, border: colors.action, text: colors.onAction }
      : variant === "secondary"
        ? { bg: colors.surfaceRaised, border: colors.border, text: colors.ink }
        : variant === "success"
          ? { bg: colors.successLight, text: colors.success }
          : variant === "outline" || variant === "ghost"
            ? {
                ...baseVariant,
                bg: "transparent",
                border: variant === "outline" ? colors.borderStrong : undefined,
                text: colors.brandStrong,
              }
            : baseVariant;
  const s = sizeStyles[size];
  const isDisabled = Boolean(
    disabled ||
      loading ||
      accessibilityState?.disabled ||
      rest["aria-disabled"],
  );
  const android = Platform.OS === "android";

  return (
    <Pressable
      {...rest}
      onPress={(event) => {
        if (isDisabled) return;
        onPress?.(event);
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: loading || accessibilityState?.busy,
      }}
      aria-disabled={isDisabled}
      aria-busy={loading || rest["aria-busy"] || accessibilityState?.busy}
      aria-checked={rest["aria-checked"] ?? accessibilityState?.checked}
      aria-selected={rest["aria-selected"] ?? accessibilityState?.selected}
      aria-expanded={rest["aria-expanded"] ?? accessibilityState?.expanded}
      disabled={isDisabled}
      onPressIn={(event) => {
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        onPressOut?.(event);
      }}
      hitSlop={hitSlop ?? Math.max(0, ((android ? 48 : 44) - s.height) / 2)}
      android_ripple={
        android && !isDisabled
          ? {
              color:
                variant === "primary" || variant === "danger"
                  ? "#FFFFFF26"
                  : "#00000014",
              foreground: true,
            }
          : undefined
      }
      style={({ pressed }) => [
        styles.base,
        Platform.OS === "ios" &&
          !highContrast &&
          !isDisabled &&
          !pressed &&
          variant === "primary" && {
            boxShadow: isDark
              ? "0px 2px 7px rgba(236,0,140,0.22), inset 0px 1px 0px rgba(255,255,255,0.20)"
              : "0px 2px 5px rgba(173,0,99,0.15), inset 0px 1px 0px rgba(255,255,255,0.22)",
          },
        {
          backgroundColor: v.bg,
          borderColor: v.border ?? "transparent",
          borderWidth:
            v.border && (variant === "outline" || variant === "secondary")
              ? StyleSheet.hairlineWidth
              : 0,
          minHeight: s.height,
          paddingVertical: size === "sm" ? 6 : 8,
          paddingHorizontal: s.paddingH,
          borderRadius: android ? s.height / 2 : 13,
          opacity: pressed && !android && !isDisabled ? 0.65 : 1,
        },
        isDisabled && !loading && styles.disabled,
        style,
      ]}
    >
      {({ pressed }) => (
        <ButtonContent pressed={pressed} loading={loading} color={v.text}>
          {icon}
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[
              styles.label,
              {
                color: v.text,
                fontFamily: Platform.OS === "ios" ? "System" : undefined,
                fontWeight: android ? "500" : "600",
                fontSize: s.fontSize,
                lineHeight: Math.ceil(s.fontSize * 1.35),
              },
            ]}
          >
            {label}
          </Text>
        </ButtonContent>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minWidth: 0,
    alignSelf: "stretch",
    maxWidth: "100%",
    overflow: "hidden",
  },
  label: {
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "center",
  },
  disabled: { opacity: 0.52 },
});
