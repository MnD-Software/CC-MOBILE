import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import {
  Animated,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { GlossSheen } from "@/components/ui/GlossSheen";
import { tokens } from "@/theme/tokens";
import { selectionFeedback } from "@/native/haptics";
import { useTheme } from "@/theme/ThemeProvider";
import { usePressMotion } from "@/design/usePressMotion";

const MotionPressable = Animated.createAnimatedComponent(Pressable);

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
  { height: number; fontSize: number; paddingH: number; radius: number }
> = {
  // A compact visual size still receives a 48 dp hit area through hitSlop.
  sm: { height: 40, fontSize: 13, paddingH: 14, radius: tokens.radius.pill },
  md: { height: 48, fontSize: 14, paddingH: 18, radius: tokens.radius.pill },
  lg: { height: 54, fontSize: 16, paddingH: 22, radius: tokens.radius.pill },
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
  const { colors } = useTheme();
  const baseVariant = variantStyles[variant];
  const v =
    variant === "primary"
      ? { bg: colors.action, border: colors.action, text: colors.onAction }
      : variant === "secondary"
        ? { bg: colors.glass, text: colors.ink }
        : variant === "success"
          ? { bg: colors.successLight, text: colors.success }
          : variant === "outline" || variant === "ghost"
            ? {
                ...baseVariant,
                bg: variant === "outline" ? colors.brandLight : "transparent",
                border: undefined,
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
  const press = usePressMotion(isDisabled);

  return (
    <MotionPressable
      {...rest}
      onPress={(event) => {
        void selectionFeedback();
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
        press.pressIn();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        press.pressOut();
        onPressOut?.(event);
      }}
      hitSlop={hitSlop ?? (size === "sm" ? 4 : undefined)}
      style={[
        styles.base,
        {
          backgroundColor: v.bg,
          borderColor: v.border ?? "transparent",
          borderWidth: 0,
          minHeight: s.height,
          paddingVertical: size === "sm" ? 9 : 12,
          paddingHorizontal: s.paddingH,
          borderRadius: s.radius,
        },
        isDisabled && styles.disabled,
        {
          transform: [{ scale: press.scale }],
        },
        style,
      ]}
    >
      {variant !== "ghost" ? (
        <GlossSheen
          highlight={false}
          surface={variant === "secondary" || variant === "outline"}
          strength={variant === "secondary" ? 0.75 : 1}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator color={v.text} size="small" />
      ) : (
        <>
          {icon}
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[
              styles.label,
              {
                color: v.text,
                fontSize: s.fontSize,
                lineHeight: Math.ceil(s.fontSize * 1.35),
              },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </MotionPressable>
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
