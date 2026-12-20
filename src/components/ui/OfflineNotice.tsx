import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet } from "react-native";
import { MessageSurface } from "./MessageSurface";
import { Text } from "@/components/ui/Typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useConnectivityState } from "@/platform/connectivity";
import { useTheme } from "@/theme/ThemeProvider";

/** A quiet, persistent recovery cue shown only after a real transport error. */
export function OfflineNotice() {
  const { colors } = useTheme();
  const connectivity = useConnectivityState();
  const insets = useSafeAreaInsets();
  if (connectivity !== "offline") return null;
  return (
    <MessageSurface
      floating
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.notice, { top: insets.top + 5 }]}
    >
      <Ionicons name="cloud-offline-outline" color={colors.warning} size={16} />
      <Text style={[styles.copy, { color: colors.ink }]}>
        You’re offline. Your bag and any orders saved to this account are still
        available.
      </Text>
    </MessageSurface>
  );
}

const styles = StyleSheet.create({
  notice: {
    position: "absolute",
    alignSelf: "center",
    width: "90%",
    maxWidth: 420,
    zIndex: 30,
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
  },
  copy: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textAlign: "center",
  },
});
