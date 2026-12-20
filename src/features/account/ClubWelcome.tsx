import { PinkSimba } from "./PinkSimba";
import { View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { clubWelcomeCopy } from "./club-welcome-copy";

export function ClubWelcome({ name }: { name?: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: name?.trim() ? -17 : 0,
      }}
    >
      <View style={{ flex: 1, gap: 5, paddingBottom: 8 }}>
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
      <View style={{ alignItems: "center" }}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 0,
            width: 70,
            height: 7,
            borderRadius: 36,
            backgroundColor: colors.ink,
            opacity: 0.08,
          }}
        />
        <PinkSimba size={108} />
      </View>
    </View>
  );
}
