import { Alert, Share } from "react-native";
import { designCode } from "./design-copy";
export function shareDesign(draft: Parameters<typeof designCode>[0]) {
  Alert.alert(
    "Share an editable copy?",
    "Anyone with this code can see the cake design, including the message and topper. Your original stays private.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Share copy",
        onPress: async () => {
          try {
            const code = designCode(draft);
            const message =
              "Make this cake your own in Cake City. Open DIY, then Saved, then Open a shared design. Paste this message.\n" +
              code;
            if (
              typeof navigator !== "undefined" &&
              navigator.product !== "ReactNative" &&
              navigator.share
            )
              await navigator.share({ text: message });
            else await Share.share({ message });
          } catch (e) {
            if (e instanceof Error && e.name === "AbortError") return;
            Alert.alert(
              "Could not share this copy",
              "Open the cake and save your design again.",
            );
          }
        },
      },
    ],
  );
}
