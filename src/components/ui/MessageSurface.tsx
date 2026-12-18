import { Platform, View, type ViewProps } from "react-native";
import { GlassSurface } from "@/components/storefront/GlassSurface";

/** iOS status messages share the app's accessible glass treatment. */
export function MessageSurface(props: ViewProps) {
  return Platform.OS === "ios" ? (
    <GlassSurface {...props} />
  ) : (
    <View {...props} />
  );
}
