import { File, Paths, Directory } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { randomUUID } from "expo-crypto";
import { Platform } from "react-native";

const prefix = "data:image/png;base64,";
export async function shareCakePortrait(uri: string) {
  if (
    uri.length > 2_000_000 ||
    !uri.startsWith(prefix + "iVBORw0KGgo") ||
    uri.length < 128
  )
    throw new Error("Invalid cake portrait");
  if (Platform.OS === "web") {
    const link = document.createElement("a");
    link.href = uri;
    link.download = "Cake-City-design.png";
    link.click();
    return;
  }
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing unavailable");
  const folder = new Directory(Paths.cache, "cake-portraits");
  folder.create({ idempotent: true, intermediates: true });
  // Android share targets may open the content URI after the chooser returns.
  // Only expire old exports from this dedicated cache, never the current file.
  for (const item of folder.list()) {
    if (
      item instanceof File &&
      item.name.endsWith(".png") &&
      item.modificationTime &&
      item.modificationTime < Date.now() - 86400000
    ) {
      try {
        item.delete();
      } catch {
        /* The OS may already have evicted the file. */
      }
    }
  }
  const file = new File(folder, "Cake-City-" + randomUUID() + ".png");
  file.create();
  await file.write(uri.slice(prefix.length), { encoding: "base64" });
  if (!file.size) throw new Error("Empty cake portrait");
  await Sharing.shareAsync(file.uri, {
    mimeType: "image/png",
    UTI: "public.png",
    dialogTitle: "Share your Cake City design",
  });
}
