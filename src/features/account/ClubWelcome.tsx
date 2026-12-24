import { PinkSimba, SimbaPaws } from "./PinkSimba";
import { clubLayout } from "./member-card";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { clubWelcomeCopy } from "./club-welcome-copy";

export function ClubWelcome({
  name,
  perched = false,
}: {
  name?: string;
  perched?: boolean;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const { compact, welcomeSize } = clubLayout(width, height);
  return (
    <View
      pointerEvents="box-none"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        ...(perched && {
          alignSelf: "center",
          width: compact ? "98%" : "95%",
          maxWidth: 396,
          marginBottom: compact ? -9 : -12,
          zIndex: 1,
        }),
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
      <View
        pointerEvents="none"
        style={{
          alignSelf: perched ? "flex-end" : "center",
          marginRight: perched ? 12 : 0,
        }}
      >
        <View
          style={
            perched
              ? { height: welcomeSize * 0.81, overflow: "hidden" }
              : undefined
          }
        >
          <PinkSimba size={welcomeSize} animate={false} />
        </View>
        {perched && (
          <View
            style={{
              position: "absolute",
              bottom: -welcomeSize * 0.068,
              left: 0,
            }}
          >
            <SimbaPaws size={welcomeSize} />
          </View>
        )}
      </View>
    </View>
  );
}
