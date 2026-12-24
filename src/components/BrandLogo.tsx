import { Image, type ImageProps } from "expo-image";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { tokens } from "@/theme/tokens";
import { useValentines } from "@/features/editorial/ValentineSeason";
import { ValentineFlowers } from "@/features/editorial/ValentineFlowers";

export const cakeCityBrand = {
  pink: tokens.color.brand,
  pinkAccessible: tokens.color.brandStrong,
  pinkPressed: tokens.color.brandPressed,
  pinkSoft: tokens.color.surfaceTint,
  cyan: tokens.color.accent,
  cyanSoft: tokens.color.accentLight,
  cocoa: tokens.color.cocoa,
  ink: tokens.color.ink,
  muted: tokens.color.muted,
  background: tokens.color.background,
  surface: tokens.color.surface,
  border: tokens.color.border,
  error: tokens.color.error,
  errorSoft: tokens.color.errorLight,
} as const;

type BrandLogoProps = {
  source?: ImageProps["source"];
  width?: number;
  header?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function BrandLogo({
  source = require("../../assets/cake-city-logo.png"),
  width = 126,
  header = false,
  style,
}: BrandLogoProps) {
  const valentines = useValentines();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Cake City, Celebrate with Love"
      style={[
        styles.frame,
        header
          ? { width: Math.min(68, width), height: 40, flexShrink: 1 }
          : { width, height: (width * 46) / 137 },
        style,
      ]}
    >
      <Image
        source={source}
        transition={0}
        contentFit="contain"
        cachePolicy="memory-disk"
        style={StyleSheet.absoluteFill}
      />
      {header &&
        valentines.length > 0 &&
        (!valentines[0].story.occasion ||
          valentines[0].story.occasion === "valentines") && (
          <ValentineFlowers
            width={width < 60 ? 22 : 30}
            style={{ position: "absolute", top: -2, right: -7 }}
          />
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    justifyContent: "center",
  },
});
