import { fromByteArray } from "base64-js";

// The Android Expo Image data loader decodes everything after the comma as
// Base64. This form also works with iOS and web, including non-ASCII labels.
export function svgUri(xml: string) {
  return (
    "data:image/svg+xml;base64," + fromByteArray(new TextEncoder().encode(xml))
  );
}
