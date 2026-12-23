import { useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Image } from "expo-image";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { clearPreviews } from "@/features/studio/design-previews";
import { clearAuthArt } from "@/features/auth/authArtwork";
import { clearCatalogueCache } from "@/features/commerce/catalogue-cache";
import { clearProductLookup } from "@/features/commerce/api";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";
import { Disclosure } from "@/components/ui/Disclosure";
import { performHaptic } from "@/design/haptics";
import { clearTemporaryData, releaseBrowseQueries } from "./cache-cleanup";

function CacheControls() {
  const { colors } = useTheme();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string[] | null>(null);
  const clearing = useRef(false);
  async function clear() {
    if (clearing.current) return;
    clearing.current = true;
    setBusy(true);
    setFailed(null);
    try {
      const queries = await clearTemporaryData({
        "browsing history cache": () => releaseBrowseQueries(client),
      });
      const files = await clearTemporaryData({
        "product lookups": clearProductLookup,
        "offline catalogue": clearCatalogueCache,
        "design previews": clearPreviews,
        "sign-in artwork": clearAuthArt,
        ...(Platform.OS === "web"
          ? {}
          : {
              "photos on disk": () => Image.clearDiskCache(),
              "photos in memory": () => Image.clearMemoryCache(),
            }),
      });
      const errors = [...queries, ...files];
      setFailed(errors);
      void performHaptic(errors.length ? "warning" : "success");
    } finally {
      clearing.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: colors.muted, lineHeight: 20 }}>
        Clear{" "}
        {Platform.OS === "web"
          ? "offline cake listings and design previews"
          : "cached photos, offline cake listings and design previews"}
        . Your sign-in, bag, orders and editable designs stay saved.
      </Text>
      {failed ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
        >
          <Ionicons
            name={failed.length ? "alert-circle-outline" : "checkmark-circle"}
            size={19}
            color={failed.length ? colors.error : colors.success}
          />
          <Text style={{ flex: 1, color: colors.ink, lineHeight: 19 }}>
            {failed.length
              ? "Couldn’t clear " + failed.join(", ") + ". Please retry."
              : "Cache cleared. New items will be cached as you browse."}
          </Text>
        </View>
      ) : null}
      <Button
        label={
          busy
            ? "Clearing…"
            : failed?.length
              ? "Retry clearing cache"
              : "Clear cache"
        }
        loading={busy}
        disabled={busy}
        onPress={() => void clear()}
      />
    </View>
  );
}
export function StorageSettings() {
  return (
    <Disclosure title="Storage & cache">
      <CacheControls />
    </Disclosure>
  );
}
