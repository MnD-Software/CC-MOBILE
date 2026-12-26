import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";

// The widget cannot read the app's private bundle or Expo's asset cache.
// Share only this public brand image, never an order or account identifier.
export async function islandSimba(): Promise<string | undefined> {
  try {
    const group = Paths.appleSharedContainers["group.ke.co.cakecity.mobile"];
    if (!group) return;
    const image = new File(group, "cake-city-chef-v1.png");
    if (image.exists && image.size > 0) return image.uri;
    const asset = await Asset.fromModule(
      require("../../assets/simba-chef.png"),
    ).downloadAsync();
    if (!asset.localUri) return;
    const source = new File(asset.localUri);
    if (!source.exists || !source.size) return;
    source.copy(image);
    if (image.exists && image.size === source.size) return image.uri;
  } catch {
    // The system symbol is always available, including older installations.
  }
}
