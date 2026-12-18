import { View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { clubWelcomeCopy } from "./club-welcome-copy";

export function ClubWelcome({ name }: { name?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 5 }}>
      <Text
        accessibilityRole="header"
        style={{
          fontWeight: "700",
          letterSpacing: -0.9,
          fontSize: 28,
          lineHeight: 34,
          color: colors.ink,
        }}
      >
        {name?.trim() ? "Welcome, " + name.trim() : "Cake City Club"}
      </Text>
      {!name?.trim() ? (
        <Text style={{ fontSize: 15, lineHeight: 21, color: colors.muted }}>
          {clubWelcomeCopy(new Date()).message}
        </Text>
      ) : null}
    </View>
  );
}
