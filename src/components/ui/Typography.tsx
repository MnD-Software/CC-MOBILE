import { forwardRef } from "react";
import {
  Platform,
  StyleSheet,
  Text as NativeText,
  type TextInstance,
  type TextProps,
} from "react-native";

/** Keep the familiar display face for headings; functional copy uses the
 * platform's UI font for crisp small labels, prices and form values. */
export const brandFontFamily =
  Platform.OS === "ios" ? "AmericanTypewriter" : undefined;

export const Text = forwardRef<TextInstance, TextProps>(function Text(
  { style, ...props },
  ref,
) {
  const flat = StyleSheet.flatten(style);
  const weight = flat?.fontWeight;
  const bold = weight === "bold" || Number(weight) >= 600;
  const display =
    props.accessibilityRole === "header" || (flat?.fontSize ?? 14) >= 20;
  const family =
    Platform.OS === "ios" && display
      ? bold
        ? "AmericanTypewriter-Bold"
        : "AmericanTypewriter"
      : undefined;
  return (
    <NativeText
      {...props}
      ref={ref}
      style={[family ? { fontFamily: family } : undefined, style]}
    />
  );
});
