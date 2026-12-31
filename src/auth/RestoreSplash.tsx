import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandSplash } from "@/components/ui/BrandSplashArtwork";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { useConnectivityState } from "@/platform/connectivity";

export function RestoreSplash({
  waiting,
  paused,
  retry,
}: {
  waiting: boolean;
  paused: boolean;
  retry: () => void;
}) {
  const offline = useConnectivityState() === "offline";
  const insets = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <BrandSplash />
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(18, insets.bottom + 8) },
        ]}
      >
        {waiting ? (
          <View style={styles.notice}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={styles.title}
            >
              {offline ? "You're offline" : "Reconnecting"}
            </Text>
            <Text style={styles.message}>
              {offline
                ? "We'll try again when you're back online."
                : "We'll keep trying automatically."}
            </Text>
            {!paused ? (
              <Button size="sm" label="Try again" onPress={retry} />
            ) : null}
          </View>
        ) : (
          <CakeCityLoader
            size={26}
            color="#FFFFFF"
            accessibilityLabel="Opening Cake City"
          />
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  footer: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
    alignItems: "center",
  },
  notice: {
    backgroundColor: "#410019F5",
    padding: 16,
    borderRadius: 22,
    width: "100%",
    maxWidth: 380,
    gap: 8,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  message: { color: "#FFE1EB", fontSize: 14, textAlign: "center" },
});
