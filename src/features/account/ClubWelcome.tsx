import { PinkSimba } from "./PinkSimba";
import { clubLayout } from "./member-card";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { clubWelcomeCopy } from "./club-welcome-copy";

export function ClubWelcome({ name }: { name?: string }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const { compact, welcomeSize } = clubLayout(width, height);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: name?.trim() ? (compact ? -12 : -15) : 0,
      }}
    >
      <View style={{ flex: 1, gap: 5, paddingBottom: 8 }}>
        <Text
          accessibilityRole="header"
          style={{
            fontWeight: "700",
            letterSpacing: -0.9,
            fontSize: compact ? 21 : 24,
            lineHeight: compact ? 26 : 29,
            color: colors.ink,
          }}
        >
          {name?.trim() ? "Welcome, " + name.trim() : "Cake City Club"}
        </Text>
        {!name?.trim() ? (
          <Text
            style={{
              fontSize: compact ? 13 : 14,
              lineHeight: 19,
              color: colors.muted,
            }}
          >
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
            width: welcomeSize * 0.64,
            height: 7,
            borderRadius: 36,
            backgroundColor: colors.ink,
            opacity: 0.08,
          }}
        />
        <PinkSimba size={welcomeSize} />
      </View>
    </View>
  );
}
