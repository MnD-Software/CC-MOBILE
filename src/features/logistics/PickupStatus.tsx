import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import type { Trip } from "./api";

export function PickupStatus({ task }: { task: Trip }) {
  const { colors } = useTheme();
  const status = task.pickup;
  if (!status || !["assigned", "rescheduled", "accepted"].includes(task.status))
    return null;
  const ink = status.ready ? colors.success : colors.warning;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        backgroundColor: status.ready
          ? colors.successLight
          : colors.warningLight,
        borderRadius: 14,
        gap: 10,
        padding: 12,
      }}
    >
      <Ionicons
        name={status.ready ? "checkmark-circle" : "time-outline"}
        color={ink}
        size={20}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: ink, fontWeight: "700", fontSize: 14 }}>
          {status.stage}
        </Text>
        <Text style={{ color: colors.ink, fontSize: 13 }}>
          {status.location} · Contact {status.contact}
        </Text>
      </View>
    </View>
  );
}
