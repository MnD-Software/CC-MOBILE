import { Pressable } from "react-native";
import { RewardTicket } from "@/components/ui/RewardTicket";
import { useTheme } from "@/theme/ThemeProvider";
import { money } from "@/features/commerce/contracts";

export function ClubRewardTicket({
  compact = false,
  remaining,
  value,
  onPress,
  paused,
}: {
  compact?: boolean;
  remaining: number;
  value: number;
  onPress: () => void;
  paused: boolean;
}) {
  const { colors, isDark } = useTheme();
  const ready = remaining === 0;
  const action = ready ? "Review reward" : "Browse cakes";
  const subtitle = ready
    ? paused
      ? "Redemption on hold"
      : "Ready to use"
    : `${remaining.toLocaleString("en-KE")} ${remaining === 1 ? "point" : "points"} to go`;
  return (
    <Pressable
      testID="club-next-reward"
      accessibilityRole="button"
      accessibilityLabel={`${money(value)} off. ${subtitle}. ${action}`}
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: compact ? 15 : 20,
        shadowColor: isDark ? "#000000" : "#670536",
        shadowOpacity: isDark ? 0.4 : 0.21,
        shadowRadius: 11,
        shadowOffset: { width: 0, height: pressed ? 2 : 6 },
        elevation: pressed ? 2 : 5,
        transform: [{ translateY: pressed ? 2 : 0 }],
      })}
    >
      <RewardTicket
        compact={compact}
        title={ready ? "Your Club reward" : "Next reward"}
        value={money(value) + " off"}
        detail={subtitle}
        action={action}
        notchColor={colors.background}
      />
    </Pressable>
  );
}
