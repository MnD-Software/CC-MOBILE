import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";

export function AppVersion() {
  const { colors } = useTheme();
  const { isUpdatePending, isDownloading, currentlyRunning, downloadError } =
    Updates.useUpdates();
  const version = Constants.nativeAppVersion ?? Constants.expoConfig?.version;
  if (!version) return null;
  const build = Constants.nativeBuildVersion;
  const date = currentlyRunning.createdAt;
  const status = isUpdatePending
    ? "Update ready for next launch"
    : isDownloading
      ? "Downloading update"
      : downloadError
        ? "Update unavailable"
        : date && !currentlyRunning.isEmbeddedLaunch
          ? "Updated " +
            date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
          : "";
  return (
    <Text
      style={{
        color: colors.muted,
        textAlign: "center",
        fontSize: 12,
        lineHeight: 18,
        paddingVertical: 8,
      }}
    >
      {["Cake City " + version + (build ? " (" + build + ")" : ""), status]
        .filter(Boolean)
        .join("  ·  ")}
    </Text>
  );
}
