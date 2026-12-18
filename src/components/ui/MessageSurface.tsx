import { View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

export function MessageSurface({ style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: colors.surfaceRaised,
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    />
  );
}
