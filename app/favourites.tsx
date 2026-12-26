import { useShortlists } from "@/features/commerce/Shortlists";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { productGrid } from "@/features/commerce/product-grid";
import { useAuth } from "@/auth/AuthProvider";
import { Feedback, ProductTile, Screen } from "@/components/ui/Commerce";
import {
  CATALOGUE_GC_TIME_MS,
  CATALOGUE_STALE_TIME_MS,
  shopApi,
} from "@/features/commerce/api";
import { selectSavedSlugs, usePreferences } from "@/features/commerce/store";

/**
 * Saved cakes are explicitly device-local until the account API publishes a
 * server-backed favourites endpoint. Each slug is resolved again before it is
 * rendered, so deleted products can never reappear from AsyncStorage.
 */
export default function Favourites() {
  const { customer } = useAuth();
  const lists = useShortlists(customer?.id);
  const saved = usePreferences(selectSavedSlugs);
  const { fontScale } = useWindowDimensions();
  const [available, setAvailable] = useState(0);
  const { tileWidth, gap, inset } = productGrid(available, fontScale, true);
  const query = useQuery({
    queryKey: ["saved-products", ...saved],
    enabled: saved.length > 0,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    refetchOnMount: false,
    queryFn: ({ signal }) => shopApi.productsByIdentifier(saved, signal),
  });

  return (
    <Screen
      title="Saved cakes"
      subtitle={
        customer
          ? `${customer.first_name}'s shortlist for the next celebration.`
          : "Your shortlist for the next celebration."
      }
      back
    >
      {lists.header}
      <Feedback
        art="saved"
        loading={query.isPending && saved.length > 0}
        error={query.error}
        empty={
          !saved.length
            ? "Save a cake to find it here."
            : query.isSuccess && !query.data.length
              ? "Those saved cakes are no longer in today’s collection."
              : undefined
        }
        onRetry={() => void query.refetch()}
      />
      {query.data?.length ? (
        <View
          onLayout={({ nativeEvent }) => setAvailable(nativeEvent.layout.width)}
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap,
            paddingHorizontal: inset,
          }}
        >
          {tileWidth > 0 &&
            query.data
              .filter((cake) => lists.show(cake.slug))
              .map((cake) => (
                <View key={cake.id} style={{ width: tileWidth, gap: 6 }}>
                  <ProductTile
                    product={cake}
                    compact
                    layout="shop"
                    width={tileWidth}
                  />
                  {lists.action(cake.slug)}
                </View>
              ))}
        </View>
      ) : null}
    </Screen>
  );
}
