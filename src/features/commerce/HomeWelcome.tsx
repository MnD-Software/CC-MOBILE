import { useState } from "react";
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
  const hour = (new Date().getUTCHours() + 3) % 24;
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <View style={{ gap: 10, paddingTop: 0, paddingBottom: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            minHeight: 44,
            justifyContent: "center",
            flex: 1,
            minWidth: 0,
            paddingRight: 52,
          }}
        >
          <Text
            style={{
              color: colors.ink,
              fontSize: 20,
              fontWeight: "700",
              letterSpacing: -0.7,
            }}
          >
            {greeting}
            {customer?.first_name ? `, ${customer.first_name}` : ""}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Personalise your Club colours"
        onPress={() => setAppearanceOpen(true)}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 22,
        }}
      >
        {({ pressed }) => (
          <PinkSimbaArtist pressed={pressed} animate={!appearanceOpen} />
        )}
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
