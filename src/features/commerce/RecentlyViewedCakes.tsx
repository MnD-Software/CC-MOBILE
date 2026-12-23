import { useEffect, useRef, useState } from "react";
import { FlatList, type StyleProp, type ViewStyle } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { z } from "zod";
import { useAuth } from "@/auth/AuthProvider";
import { api } from "@/api/client";
import { useScreenActive } from "@/design/useScreenActive";
import { performHaptic } from "@/design/haptics";
import { ProductTile, useToast } from "@/components/ui/Commerce";
import { repeatOrder } from "@/features/experience/ExperienceScreen";
import { useBag } from "./store";
import type { StoreProduct } from "./contracts";

const purchasesSchema = z.object({
  purchases: z.array(
    z.object({ product_id: z.number(), reference: z.string() }),
  ),
});

export function RecentlyViewedCakes({
  products,
  width,
  contentContainerStyle,
  previewOnly = false,
}: {
  products: StoreProduct[];
  width: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  previewOnly?: boolean;
}) {
  const { customer } = useAuth();
  const active = useScreenActive();
  const toast = useToast();
  const owner = useRef(customer?.id);
  const inFlight = useRef(false);
  const [busyProduct, setBusyProduct] = useState<number | null>(null);
  owner.current = customer?.id;
  useEffect(() => {
    owner.current = customer?.id;
    setBusyProduct(null);
    return () => {
      owner.current = undefined;
    };
  }, [customer?.id]);
  const ids = [...new Set(products.map((product) => product.id))]
    .sort((a, b) => a - b)
    .slice(0, 30)
    .join(",");
  const purchases = useQuery({
    queryKey: ["app-orders", customer?.id, "recently-purchased", ids],
    enabled: !!customer && active && !!ids && !previewOnly,
    staleTime: 30_000,
    retry: false,
    queryFn: async ({ signal }) =>
      purchasesSchema.parse(
        await api.get(
          `/v1/experience/purchased-products?product_ids=${encodeURIComponent(ids)}`,
          { auth: true, signal },
        ),
      ),
  });
  const references = new Map(
    purchases.data?.purchases.map((purchase) => [
      purchase.product_id,
      purchase.reference,
    ]),
  );
  async function reorder(product: StoreProduct, reference: string) {
    if (inFlight.current || !owner.current) return;
    const customerId = owner.current;
    inFlight.current = true;
    setBusyProduct(product.id);
    try {
      const lines = await repeatOrder(reference, product.id);
      if (owner.current !== customerId) return;
      if (!lines.length) return;
      if (!useBag.getState().addBundle(lines))
        throw Error("Your bag is full. Review it before adding more.");
      void performHaptic("addToCart");
      router.push("/cart");
    } catch (error) {
      if (owner.current === customerId)
        toast(
          error instanceof Error
            ? error.message
            : "Please try reordering again.",
        );
    } finally {
      inFlight.current = false;
      if (owner.current === customerId) setBusyProduct(null);
    }
  }
  const tileWidth = Math.round(Math.max(120, Math.min(142, width * 0.79)));
  return (
    <FlatList
      contentContainerStyle={contentContainerStyle}
      data={products}
      horizontal
      directionalLockEnabled
      decelerationRate="fast"
      snapToInterval={tileWidth + 13}
      initialNumToRender={3}
      keyExtractor={(product) => String(product.id)}
      maxToRenderPerBatch={3}
      extraData={[purchases.data, busyProduct]}
      renderItem={({ item }) => {
        const reference = references.get(item.id);
        return (
          <ProductTile
            compact
            layout="recent"
            product={item}
            width={tileWidth}
            onReorder={
              reference ? () => void reorder(item, reference) : undefined
            }
            reordering={busyProduct === item.id}
            reorderDisabled={previewOnly || busyProduct !== null}
          />
        );
      }}
      showsHorizontalScrollIndicator={false}
      windowSize={3}
    />
  );
}
