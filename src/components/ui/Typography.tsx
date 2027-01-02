import { forwardRef } from "react";
import {
  PixelRatio,
  Platform,
  StyleSheet,
  Text as NativeText,
  type TextInstance,
  type TextProps,
} from "react-native";

/** Keep the familiar display face for headings; functional copy uses the
 * platform's UI font for crisp small labels, prices and form values. */
export const brandFontFamily =
  Platform.OS === "ios"
    ? "AmericanTypewriter"
    : Platform.OS === "android"
      ? "serif"
      : undefined;

const native = Platform.OS !== "web";
const lowerDensity = native && PixelRatio.get() <= 2;

export const Text = forwardRef<TextInstance, TextProps>(function Text(
  { style, ...props },
  ref,
) {
  const flat = StyleSheet.flatten(style);
  const weight = flat?.fontWeight;
  const bold = weight === "bold" || Number(weight) >= 600;
  const size = flat?.fontSize ?? 14;
  // A responsive title remains a title when a narrower screen reduces it.
  // Leave explicit faces (including System controls) and text scaling alone.
  const display =
    props.accessibilityRole === "header" ||
    props.role === "heading" ||
    size >= 20 ||
    (size >= 18 && bold && (flat?.lineHeight ?? 0) >= 22);
  const face =
    native && !flat?.fontFamily && display
      ? bold
        ? styles.titleBold
        : styles.title
      : undefined;
  const small = lowerDensity && !display && !flat?.fontFamily && size <= 14;
  return (
    <NativeText
      {...props}
      ref={ref}
      style={[
        Platform.OS === "android" &&
        flat?.lineHeight &&
        flat.lineHeight >= size * 1.2
          ? styles.fitted
          : undefined,
        style,
        face,
        small && Number(weight) >= 800 && styles.smallBold,
        small &&
          (!weight || weight === "normal" || Number(weight) === 400) &&
          styles.smallRegular,
        small && (flat?.letterSpacing ?? 0) < 0 && styles.openSpacing,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  title: { fontFamily: brandFontFamily, fontWeight: "400" },
  titleBold: {
    fontFamily:
      Platform.OS === "ios" ? "AmericanTypewriter-Bold" : brandFontFamily,
    fontWeight: "700",
  },
  fitted: { includeFontPadding: false },
  smallBold: { fontWeight: "700" },
  smallRegular: { fontWeight: "500" },
  openSpacing: { letterSpacing: 0 },
});
