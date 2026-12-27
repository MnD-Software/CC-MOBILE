import { useState, useEffect } from "react";
import { useScreenActive } from "@/design/useScreenActive";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ClubAppearanceControl } from "@/features/account/ClubAppearance";
import { Pressable, View } from "react-native";
import { PinkSimbaArtist } from "@/features/account/PinkSimba";
import { useAuth } from "@/auth/AuthProvider";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

export function HomeWelcome() {
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const { customer } = useAuth();
  const { colors } = useTheme();
  const active = useScreenActive();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, [active]);
  const kenya = new Date(now + 3 * 3600000);
  const hour = kenya.getUTCHours();
  const holiday =
    kenya.getUTCMonth() === 0 && kenya.getUTCDate() === 1
      ? "Happy New Year"
      : kenya.getUTCMonth() === 11 && kenya.getUTCDate() === 25
        ? "Merry Christmas"
        : null;
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text
        style={{
          flex: 1,
          color: colors.ink,
          fontSize: 18,
          lineHeight: 24,
          fontWeight: "700",
          letterSpacing: -0.5,
        }}
      >
        {holiday ?? greeting}
        {customer?.first_name ? `, ${customer.first_name}` : ""}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Personalise your Club colours"
        onPress={() => setAppearanceOpen(true)}
        style={{
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 22,
        }}
      >
        <View style={{ transform: [{ scale: 0.88 }] }}>
          <PinkSimbaArtist />
        </View>
      </Pressable>
      <BottomSheet
        visible={appearanceOpen}
        title="Club appearance"
        slideFromBottom
        onClose={() => setAppearanceOpen(false)}
      >
        <ClubAppearanceControl />
      </BottomSheet>
    </View>
  );
}
