import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { ClubAppearanceControl } from "./ClubAppearance";

const tools = [
  { key: "points", label: "How points work", title: "How Club points work" },
  { key: "appearance", label: "Club appearance", title: "Club appearance" },
] as const;

export function ClubTools({
  couponWallet,
  children,
  reward,
  pointsAction,
}: {
  couponWallet?: ReactNode;
  children?: ReactNode;
  pointsAction?: ReactNode;
  reward?: { body: ReactNode; footer: ReactNode; onClose: () => void };
}) {
  const { colors, isDark } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [active, setActive] = useState<(typeof tools)[number] | null>(null);
  const minimumWidth = Math.ceil(150 * Math.max(1, fontScale));
  return (
    <View style={{ gap: 10 }}>
      {couponWallet}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {tools.map((tool) => {
          if (tool.key === "points" && !children) return null;
          return (
            <Pressable
              key={tool.key}
              accessibilityRole="button"
              accessibilityLabel={tool.title}
              accessibilityState={{ expanded: active === tool }}
              onPress={() => setActive(tool)}
              style={({ pressed }) => ({
                flexBasis: minimumWidth,
                flexGrow: 1,
                maxWidth: "100%",
                paddingHorizontal: 12,
                paddingVertical: 9,
                gap: 5,
                borderRadius: 17,
                shadowColor: isDark ? "#000000" : "#321123",
                shadowOffset: { width: 0, height: pressed ? 1 : 4 },
                shadowOpacity: isDark ? 0.26 : 0.09,
                shadowRadius: 7,
                elevation: pressed ? 1 : 3,
                transform: [{ translateY: pressed ? 1 : 0 }],
                backgroundColor: pressed
                  ? colors.surfaceRaised
                  : colors.surface,
                borderColor: pressed ? colors.brandStrong : colors.border,
                borderWidth: 1,
                borderBottomWidth: 2,
                justifyContent: "space-between",
              })}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <ClubArtwork motif={tool.key} />
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.muted}
                />
              </View>
              <Text
                style={{
                  fontSize: 15,
                  lineHeight: 20,
                  fontWeight: "700",
                  color: colors.ink,
                }}
              >
                {tool.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <BottomSheet
        visible={!!active || !!reward}
        title={reward ? "Your Club reward" : (active?.title ?? "")}
        onClose={() => {
          if (reward) reward.onClose();
          setActive(null);
        }}
        footer={
          reward
            ? reward.footer
            : active?.key === "points"
              ? pointsAction
              : undefined
        }
        slideFromBottom
      >
        {reward ? (
          reward.body
        ) : active?.key === "points" ? (
          children
        ) : active?.key === "appearance" ? (
          <ClubAppearanceControl />
        ) : null}
      </BottomSheet>
    </View>
  );
}
