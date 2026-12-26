import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { Text } from "@/components/ui/Typography";
import { ModelScene } from "./ModelScene";
import { cakeSceneConfig, cakeWeightKg, sceneHtml } from "./cake-scene";
import { decorScene, type Border } from "./diy-spec";

const STUDIO_BACKDROP: [string, string] = ["#FBF3EF", "#E8D9DD"];

type Draft = {
  name: string;
  message: string;
  selections: Record<string, string[]>;
};
type Inventory = {
  id: number;
  name: string;
  attributes?: { value: string }[];
  variants?: Inventory[];
};

// Older drafts only recorded catalogue IDs. New ones retain the drawing inputs offline.
export async function legacyDetails(draft: Draft, signal: AbortSignal) {
  const s = draft.selections;
  const cakes = await api.get<Inventory[]>(
    "/v1/diy/inventory?search=" + encodeURIComponent(draft.name),
    { signal },
  );
  const cake = cakes.find((x) => String(x.id) === s.cake?.[0]);
  const sku = s.variant?.[0]
    ? cake?.variants?.find((x) => String(x.id) === s.variant[0])
    : cake;
  if (!sku) throw new Error("Saved size unavailable");
  const extras = s.extras?.length
    ? await api.get<Inventory[]>("/v1/diy/inventory?group=decor", { signal })
    : [];
  const names = (s.extras ?? []).map((id) => {
    const extra = extras.find((item) => String(item.id) === id);
    if (!extra) throw new Error("Saved decoration unavailable");
    return extra.name;
  });
  return {
    kg: cakeWeightKg([...(sku.attributes ?? []), { value: sku.name }]),
    names,
  };
}

export function savedScene(
  draft: Draft,
  backdrop: [string, string],
  legacy?: Awaited<ReturnType<typeof legacyDetails>>,
) {
  const s = draft.selections;
  const decor = decorScene(
    (s.decor_names ?? legacy?.names ?? []).map((name) => ({ name })),
  );
  return cakeSceneConfig({
    flavour: draft.name,
    colour: s.colour?.[0] ?? "#FFF8EE",
    tierColours: s.tier_colours,
    sizeKg: Number(s.weight_kg?.[0]) || legacy?.kg || null,
    message: draft.message,
    shape: s.shape?.[0] === "square" ? "square" : "round",
    icing: s.icing?.[0] === "hard" ? "hard" : "soft",
    border: s.border?.[0] as Border,
    accent: s.accent?.[0],
    candles: !!decor.candleStyle,
    candleStyle: decor.candleStyle,
    flower: decor.flower,
    balloons: decor.balloons,
    sprinkles: decor.sprinkles,
    digits: (s.rendered_number ?? s.number)?.[0] ?? "",
    topper: decor.topper ? (s.topper?.[0]?.trim() ?? "") : null,
    backdrop,
    reduceMotion: true,
    quality: "full",
  });
}

export function SavedCakePreview({
  draft,
  active,
  uri,
  onCapture,
}: {
  draft: Draft;
  active: boolean;
  uri?: string | null;
  onCapture: (uri: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const legacy = !draft.selections.decor_names;
  const details = useQuery({
    queryKey: [
      "saved-cake-details",
      draft.selections.cake,
      draft.selections.variant,
      draft.selections.extras,
    ],
    queryFn: ({ signal }) => legacyDetails(draft, signal),
    enabled: legacy && (active || open),
    staleTime: 60000,
    retry: false,
  });
  const draw = (active || open) && (!legacy || !!details.data);
  const scene = useMemo(() => {
    if (!draw) return null;
    const config = savedScene(draft, STUDIO_BACKDROP, details.data);
    return { config, html: sceneHtml(config) };
  }, [draw, draft, details.data]);
  const finish = useRef(onCapture);
  finish.current = onCapture;
  useEffect(() => {
    if (!active || open) return;
    if (legacy && details.isError) {
      finish.current(null);
      return;
    }
    const timer = setTimeout(() => finish.current(null), 10000);
    return () => clearTimeout(timer);
  }, [active, open, legacy, details.isError]);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Rotate " + draft.name + " in 3D"}
        onPress={() => {
          setUnavailable(false);
          setOpen(true);
        }}
        style={{
          width: "100%",
          aspectRatio: 1,
          borderRadius: 15,
          overflow: "hidden",
          backgroundColor: STUDIO_BACKDROP[0],
          justifyContent: "center",
        }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            accessibilityLabel={draft.name + " saved design"}
            contentFit="contain"
            style={{ width: "100%", height: "100%" }}
          />
        ) : scene && active && !open ? (
          <View pointerEvents="none" style={{ flex: 1 }}>
            <ModelScene
              {...scene}
              onPreviewImage={onCapture}
              onUnavailable={() => onCapture(null)}
            />
          </View>
        ) : (
          <Text
            numberOfLines={2}
            style={{
              color: "#694B51",
              fontSize: 12,
              textAlign: "center",
              padding: 8,
            }}
          >
            {uri === null ? "Preview unavailable" : "Rendering…"}
          </Text>
        )}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 5,
            right: 5,
            borderRadius: 12,
            backgroundColor: "#FFFFFFEE",
            paddingHorizontal: 6,
            paddingVertical: 4,
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
          }}
        >
          <Ionicons name="cube-outline" size={13} color="#702343" />
          <Text
            maxFontSizeMultiplier={1.25}
            style={{ color: "#702343", fontSize: 10, fontWeight: "700" }}
          >
            3D
          </Text>
        </View>
      </Pressable>
      {open ? (
        <Modal
          visible
          onRequestClose={() => setOpen(false)}
          animationType="fade"
          presentationStyle="fullScreen"
        >
          <SafeAreaView
            style={{ flex: 1, backgroundColor: STUDIO_BACKDROP[0] }}
          >
            <View
              style={{
                paddingHorizontal: 18,
                paddingVertical: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <Text
                numberOfLines={2}
                style={{
                  flex: 1,
                  color: "#412338",
                  fontWeight: "700",
                  fontSize: 20,
                  lineHeight: 26,
                }}
              >
                {draft.name}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close 3D preview"
                onPress={() => setOpen(false)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="close" size={23} color="#412338" />
              </Pressable>
            </View>
            <View style={{ flex: 1, justifyContent: "center" }}>
              {unavailable || (legacy && details.isError) ? (
                <Text
                  style={{ color: "#694B51", textAlign: "center", padding: 20 }}
                >
                  3D preview unavailable. Your design is still saved.
                </Text>
              ) : scene ? (
                <ModelScene
                  {...scene}
                  onUnavailable={() => setUnavailable(true)}
                />
              ) : (
                <Text style={{ textAlign: "center", color: "#694B51" }}>
                  Preparing preview...
                </Text>
              )}
            </View>
            <Text
              style={{
                padding: 18,
                color: "#694B51",
                fontSize: 14,
                textAlign: "center",
              }}
            >
              Drag to rotate · Pinch to zoom
            </Text>
          </SafeAreaView>
        </Modal>
      ) : null}
    </>
  );
}
