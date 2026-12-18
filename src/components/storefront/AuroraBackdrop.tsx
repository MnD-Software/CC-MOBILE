import type { PropsWithChildren } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

type AuroraBackdropProps = PropsWithChildren<{
  variant?: "app" | "auth";
  style?: StyleProp<ViewStyle>;
}>;

export function AuroraBackdrop({ children, style }: AuroraBackdropProps) {
  const { colors } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      {children}
    </View>
  );
}
