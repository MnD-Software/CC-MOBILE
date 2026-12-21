import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Image } from "expo-image";
import { Paths } from "expo-file-system";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";
import { Disclosure } from "@/components/ui/Disclosure";

function CacheControls() {
  const { colors } = useTheme();
  const [amount, setAmount] = useState<string>("Checking…");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const clearing = useRef(false);
  const measure = () => {
    try {
      const bytes = Paths.cache.size;
      setAmount(
        typeof bytes === "number" && Number.isFinite(bytes)
          ? bytes > 0 && bytes < 100000
            ? "< 0.1 MB"
            : (bytes / 1000000).toFixed(1) + " MB"
          : "Unavailable",
      );
    } catch {
      setAmount("Unavailable");
    }
  };
  useEffect(() => {
    const timer = setTimeout(measure, 300);
    return () => clearTimeout(timer);
  }, []);
  async function clear() {
    if (clearing.current) return;
    clearing.current = true;
    setBusy(true);
    setNote("");
    try {
      const disk = await Image.clearDiskCache();
      await Image.clearMemoryCache();
      setNote(
        disk
          ? "Image cache cleared. Photos will reload as you browse."
          : "Unable to clear all images. Try again.",
      );
    } catch {
      setNote("Couldn’t clear the cache. Please try again.");
    } finally {
      measure();
      clearing.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <Text style={{ fontWeight: "600", color: colors.ink }}>
          Temporary files
        </Text>
        <Text
          style={{
            fontSize: 20,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
            color: colors.brandStrong,
          }}
        >
          {amount}
        </Text>
      </View>
      <Text style={{ color: colors.muted, lineHeight: 20 }}>
        This includes photos and other temporary files. Clearing the image cache
        keeps your sign-in, orders, bag and saved designs.
      </Text>
      {note ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.ink }}>
          {note}
        </Text>
      ) : null}
      <Button
        label="Clear image cache"
        loading={busy}
        disabled={busy}
        onPress={() => void clear()}
      />
    </View>
  );
}
export function StorageSettings() {
  return Platform.OS === "web" ? null : (
    <Disclosure title="Storage & cache">
      <CacheControls />
    </Disclosure>
  );
}
