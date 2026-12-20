import { Pressable } from "react-native";
import { RewardTicket } from "@/components/ui/RewardTicket";
import { useTheme } from "@/theme/ThemeProvider";
import { money } from "@/features/commerce/contracts";

export function ClubRewardTicket({
  remaining,
  value,
  onPress,
  paused,
}: {
  remaining: number;
  value: number;
  onPress: () => void;
  paused: boolean;
}) {
  const { colors } = useTheme();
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
        borderRadius: 20,
        shadowColor: "#4E0D2D",
        shadowOpacity: 0.22,
        shadowRadius: 9,
        shadowOffset: { width: 0, height: 5 },
        elevation: 4,
        opacity: pressed ? 0.86 : 1,
      })}
    >
      <RewardTicket
        title={ready ? "Your Club reward" : "Next reward"}
        value={money(value) + " off"}
        detail={subtitle}
        action={action}
        notchColor={colors.background}
      />
    </Pressable>
  );
}
