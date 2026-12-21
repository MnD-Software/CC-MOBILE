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
  const { fontScale, width, height } = useWindowDimensions();
  const compact = width < 390 || height < 760;
  const [active, setActive] = useState<(typeof tools)[number] | null>(null);
  const minimumWidth = Math.ceil(
    (compact ? 134 : 150) * Math.max(1, fontScale),
  );
  return (
    <View style={{ gap: compact ? 10 : 14, paddingBottom: 6 }}>
      {couponWallet}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: compact ? 8 : 12,
        }}
      >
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
                paddingHorizontal: compact ? 9 : 12,
                paddingVertical: compact ? 7 : 10,
                gap: compact ? 3 : 5,
                borderRadius: 19,
                shadowColor: isDark
                  ? "#000000"
                  : tool.key === "points"
                    ? "#224C65"
                    : "#602442",
                shadowOffset: { width: 0, height: pressed ? 1 : 6 },
                shadowOpacity: isDark ? 0.36 : 0.12,
                shadowRadius: 9,
                elevation: pressed ? 1 : 4,
                transform: [{ translateY: pressed ? 2 : 0 }],
                backgroundColor: pressed
                  ? colors.surfaceRaised
                  : tool.key === "points"
                    ? isDark
                      ? "#192934"
                      : "#F0F9FF"
                    : isDark
                      ? "#34202F"
                      : "#FFF3F8",
                borderColor: pressed
                  ? colors.brandStrong
                  : tool.key === "points"
                    ? isDark
                      ? "#304552"
                      : "#D2E6F2"
                    : isDark
                      ? "#54344A"
                      : "#F3D7E6",
                borderTopColor: isDark ? "#FFFFFF26" : "#FFFFFF",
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
                  fontSize: compact ? 12.5 : 14,
                  lineHeight: compact ? 16 : 19,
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
