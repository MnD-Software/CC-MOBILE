import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CakeArtwork } from "@/components/ui/ReferenceArtwork";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { shopApi } from "./api";
import { cakeSearchIdeas, searchPhoto } from "./home-catalogue";
import { money, plainText, productPrice, type StoreProduct } from "./contracts";
import { suggestedSearchTerm } from "./search-intelligence";
import { useCakeIdeas } from "./CakeIdeas";
import { closestCakes, matchesSearchIntent } from "./cake-suggestions";

function searchPrice(product: StoreProduct) {
  const price = productPrice(product);
  return price === null ? "View options" : money(price);
}

/** Small, cancellable catalogue lookups. Suggestions are real product records. */
export function SearchPredictions({
  query,
  active,
  onSearch,
  onSelect,
  products,
  resultTerm,
  finding,
  alternatives,
}: {
  resultTerm?: string;
  finding?: boolean;
  alternatives?: string;
  products: readonly StoreProduct[];
  onSelect: () => void;
  query: string;
  active: boolean;
  onSearch: (value: string) => void;
}) {
  const { colors } = useTheme();
  const input = query.trim();
  const ideas = useMemo(
    () => (active && input.length < 2 ? cakeSearchIdeas(products, input) : []),
    [products, active, input],
  );
  const open = (product: StoreProduct) => {
    onSelect();
    router.push({
      pathname: "/product/[id]",
      params: { id: String(product.id), slug: product.slug },
    });
  };
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 220);
    return () => clearTimeout(timer);
  }, [query]);
  const corrected = suggestedSearchTerm(term);
  const searchTerm = suggestedSearchTerm(input) ?? input;
  const results = useQuery({
    queryKey: ["catalogue", "predictions", corrected ?? term],
    queryFn: ({ signal }) =>
      shopApi.products({ search: corrected ?? term, perPage: 4 }, signal),
    enabled:
      resultTerm === undefined && active && term === input && term.length >= 2,
    staleTime: 5 * 60_000,
    retry: false,
  });
  // Shop already fetched these results. Only Home needs its own lookup.
  const shared = resultTerm !== undefined;
  const direct = results.data?.data.filter((p) => matchesSearchIntent(p, term));
  const needsIdeas =
    !shared &&
    active &&
    term === input &&
    term.length >= 2 &&
    !results.isPending &&
    !direct?.length;
  const pool = useCakeIdeas(needsIdeas, term);
  const nearby = useMemo(
    () => (needsIdeas ? closestCakes(pool.data?.data ?? products, term) : null),
    [needsIdeas, pool.data, products, term],
  );
  const choices = shared ? products : (nearby?.items ?? direct ?? []);
  const loading = shared
    ? finding || resultTerm !== input
    : results.isFetching || (needsIdeas && pool.isPending);
  if (!active) return null;
  if (input.length < 2) {
    if (!ideas.some((idea) => idea.product)) return null;
    return (
      <ScrollView
        key={input}
        testID="cake-suggestions"
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          gap: 10,
          paddingHorizontal: 10,
          paddingBottom: 10,
          paddingTop: 4,
        }}
      >
        {ideas.map(({ name, product, image }) => {
          if (!product) return null;
          const label = searchPrice(product);
          return (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              accessibilityLabel={`View ${name}, ${label}`}
              onPress={() => open(product)}
              style={({ pressed }) => ({
                width: 116,
                minHeight: 44,
                gap: 3,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              {image ? (
                <View
                  style={{
                    height: 82,
                    borderRadius: 12,
                    overflow: "hidden",
                    backgroundColor: colors.surfaceRaised,
                  }}
                >
                  <CakeArtwork fillFrame source={image} />
                </View>
              ) : null}
              <Text
                numberOfLines={1}
                style={{ color: colors.ink, fontWeight: "600", fontSize: 13 }}
              >
                {name}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: colors.brandStrong,
                  fontWeight: "600",
                  fontSize: 12,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }
  return (
    <View
      testID="search-predictions"
      style={{
        padding: 10,
        gap: 2,
        backgroundColor: colors.surface,
        borderRadius: 16,
      }}
    >
      {loading || term !== input ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: colors.muted, fontSize: 11, padding: 6 }}
        >
          Finding your suggestions...
        </Text>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 11, padding: 6 }}>
          {alternatives ??
            (nearby
              ? nearby.related
                ? "Closest matches"
                : "Other cakes to explore"
              : "Suggestions")}
        </Text>
      )}
      <ScrollView
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 186 }}
        showsVerticalScrollIndicator={false}
      >
        {term === input && (!shared || resultTerm === input)
          ? choices
              .filter((p) => searchPhoto(p))
              .slice(0, 4)
              .map((product) => {
                const image = searchPhoto(product);
                return (
                  <Pressable
                    key={product.id}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${plainText(product.name)}`}
                    onPress={() => open(product)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      padding: 7,
                      minHeight: 52,
                    }}
                  >
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        overflow: "hidden",
                        backgroundColor: colors.surfaceRaised,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {image ? (
                        <CakeArtwork fillFrame source={image} />
                      ) : (
                        <Ionicons
                          name="search"
                          size={16}
                          color={colors.muted}
                        />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text
                        numberOfLines={2}
                        style={{
                          color: colors.ink,
                          fontSize: 14,
                          lineHeight: 18,
                          textAlign: "left",
                          fontWeight: "600",
                        }}
                      >
                        {plainText(product.name)}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {searchPrice(product)}
                      </Text>
                    </View>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: colors.brandLight,
                      }}
                    >
                      <Ionicons
                        name="arrow-forward"
                        size={18}
                        color={colors.brandStrong}
                      />
                    </View>
                  </Pressable>
                );
              })
          : null}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={() => onSearch(searchTerm)}
        style={{
          paddingHorizontal: 7,
          paddingVertical: 6,
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <View style={{ width: 48, alignItems: "center" }}>
          <Ionicons name="search" size={19} color={colors.brandStrong} />
        </View>
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            minWidth: 0,
            color: colors.brandStrong,
            fontSize: 13,
            fontWeight: "700",
          }}
        >
          Search “{searchTerm}”
        </Text>
      </Pressable>
    </View>
  );
}
