import { View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";

export function TrackingMapStatus({
  state,
  retry,
}: {
  state: "loading" | "ready" | "error";
  retry: () => void;
}) {
  const { colors } = useTheme();
  if (state === "ready") return null;
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        padding: 24,
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        backgroundColor: state === "error" ? colors.surface : "transparent",
      }}
    >
      {state === "loading" ? (
        <CakeCityLoader
          size={44}
          accessibilityLabel="Opening your delivery map"
        />
      ) : null}
      {state === "error" ? (
        <>
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: colors.ink,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            Your map couldn't connect
          </Text>
          <Text
            style={{
              color: colors.muted,
              textAlign: "center",
              fontSize: 12,
              lineHeight: 18,
            }}
          >
            Your order updates remain available below. Check your connection and
            try the map again.
          </Text>
          <Button
            variant="outline"
            size="sm"
            label="Retry map"
            onPress={retry}
          />
        </>
      ) : null}
    </View>
  );
}
