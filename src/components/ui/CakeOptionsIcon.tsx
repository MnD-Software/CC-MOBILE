import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { StoreProduct } from "@/features/commerce/contracts";
import { sliceArtwork } from "@/features/commerce/slice-artwork";
import { CakeArtwork } from "./ReferenceArtwork";

export function CakeOptionsIcon({
  images,
  size = 26,
}: {
  images: StoreProduct["images"];
  size?: number;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const crop = sliceArtwork(images);
  const slice = crop && !failed.includes(crop.src) ? crop : null;
  const src =
    slice?.src ??
    images.find((image) => image.src && !failed.includes(image.src))?.src;
  const diameter = size * 3.2;
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {src ? (
        <View
          style={
            slice
              ? {
                  position: "absolute",
                  width: diameter,
                  height: diameter,
                  left: size / 2 - diameter * slice.x,
                  top: size / 2 - diameter * slice.y,
                }
              : StyleSheet.absoluteFill
          }
        >
          <CakeArtwork
            source={src}
            fillFrame
            recyclingKey={src}
            onError={() =>
              setFailed((old) => (old.includes(src) ? old : [...old, src]))
            }
          />
        </View>
      ) : (
        <Ionicons name="options-outline" size={size - 6} color="#A30761" />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: size / 2, borderWidth: 1, borderColor: "#FFFFFF" },
        ]}
      />
    </View>
  );
}
