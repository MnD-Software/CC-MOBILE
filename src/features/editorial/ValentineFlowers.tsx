import { svgUri } from "../../components/ui/svg-uri";
import { Image } from "expo-image";
import { View, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

// One small, reusable botanical drawing. No network request or animation loop.
const bouquet = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 78" width="480" height="312">
    <path fill="#326552" d="M60 36Q37 3 6 18Q15 42 60 36M67 43Q88 8 119 15Q104 43 67 43M50 46Q32 40 15 76Q44 71 50 46"/>
    <path fill="#71A088" d="M58 36Q38 11 51 1Q72 11 58 36M72 48Q100 35 112 57Q87 64 72 48M27 44Q6 34 0 55Q18 60 27 44"/>
    <path stroke="#C6CE94" stroke-width="1.6" d="M12 20L41 32M77 37L111 18M22 69L43 51M78 47L106 55" fill="none"/>
    <g transform="translate(86 31) rotate(18)">
      <path fill="#FFD5D5" d="M0-14C5-27 21-19 14-6C29-6 26 12 13 10C19 25 0 26-2 14C-14 26-25 10-14 3C-27-6-14-21 0-14"/>
      <path fill="#FC7886" d="M1 0L6-11L6-4L14-1L6 3L7 13L-1 6L-10 10L-6 1L-13-7L-3-5Z"/>
      <circle r="5" fill="#FFD18D"/>
    </g>
    <path fill="#940C31" d="M32 23C29 9 50 6 58 14C77 7 89 27 79 40C89 56 70 69 58 64C43 79 24 66 25 52C12 44 15 26 32 23"/>
    <path fill="#E5173E" d="M25 47Q5 28 34 21Q32 40 55 43Q31 43 35 65Q23 60 25 47M35 20C46 2 65 16 70 24Q53 19 47 35Q35 32 35 20M73 23Q92 35 66 55Q49 66 38 60Q59 51 58 37Q69 40 73 23"/>
    <path fill="#FF5C71" d="M21 42Q13 23 34 21Q19 27 21 42M36 20Q49 4 66 20Q47 11 36 20M77 44Q88 29 73 23Q82 32 77 44M37 63Q47 57 62 59Q49 66 37 63"/>
    <path fill="#FF4355" d="M40 39Q48 20 65 27Q76 35 61 45Q57 50 44 48Q62 43 60 34Q54 28 40 39"/>
    <path fill="#730626" d="M46 40Q52 31 59 35Q62 40 53 42Q58 35 46 40"/>
    <circle cx="100" cy="44" r="5" fill="#FFB2BF"/><circle cx="105" cy="37" r="3" fill="#FFF3D5"/>
  </svg>`),
};

export function ValentineFlowers({
  width,
  style,
}: {
  width: number;
  style?: ViewStyle;
}) {
  const { highContrast } = useTheme();
  if (highContrast) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height: width * 0.65 }, style]}
    >
      <Image
        source={bouquet}
        accessible={false}
        transition={0}
        contentFit="contain"
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
