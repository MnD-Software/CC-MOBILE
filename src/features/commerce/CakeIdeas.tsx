import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { useTheme } from "@/theme/ThemeProvider";
import { CATALOGUE_STALE_TIME_MS, shopApi } from "./api";
import { packSearch, rankedIdeas } from "./cake-suggestions";

// One shared pool for unmatched searches. Typing more characters re-ranks
// the same list instead of downloading the full catalogue for each spelling.
export function useCakeIdeas(enabled: boolean, term = "") {
  const pack = packSearch(term);
  return useQuery({
    queryKey: ["catalogue", "cake-ideas", pack],
    enabled,
    queryFn: ({ signal }) =>
      shopApi.browseProducts(
        {
          perPage: 60,
          sort: "popular",
          excludeAccessories: true,
          excludeCookies: pack !== "cookie",
          excludeCupcakes: pack !== "cupcake",
          cookiesOnly: pack === "cookie",
          categories: pack === "cupcake" ? [110] : undefined,
        },
        signal,
      ),
    networkMode: "always",
    retry: false,
    staleTime: (q) => (q.state.data?.offline ? 0 : CATALOGUE_STALE_TIME_MS),
    refetchOnReconnect: "always",
  });
}

// Bundled photography only. Never manufacture orderable records, prices
// or dietary claims when the server and saved catalogue are both unavailable.
const photos = [
  {
    name: "Milk Chocolate",
    image: require("../../../assets/signature/milk-chocolate.avif"),
  },
  {
    name: "Simple Strawberry",
    image: require("../../../assets/signature/simple-strawberry.avif"),
  },
  {
    name: "Butterscotch",
    image: require("../../../assets/signature/butterscotch.avif"),
  },
  {
    name: "Fresh Fruit",
    image: require("../../../assets/signature/fresh-fruit.avif"),
  },
  {
    name: "Blueberry Delight",
    image: require("../../../assets/signature/blueberry-delight.avif"),
  },
  {
    name: "Milky Caramel",
    image: require("../../../assets/signature/milky-caramel.avif"),
  },
  { name: "Mocha", image: require("../../../assets/signature/mocha.avif") },
  {
    name: "Chocolate Chip",
    image: require("../../../assets/signature/chocolate-chip.avif"),
  },
  { name: "Passion", image: require("../../../assets/signature/passion.avif") },
  {
    name: "Strawberry Gateau",
    image: require("../../../assets/signature/strawberry-gateau.avif"),
  },
  {
    name: "Cone Truffle",
    image: require("../../../assets/signature/cone-truffle.avif"),
  },
];

export function SignatureIdeas({
  term,
  retry,
}: {
  term: string;
  retry: () => void;
}) {
  const { colors } = useTheme();
  const { items } = rankedIdeas(photos, term, (cake) => cake.name);
  return (
    <View style={{ flex: 1, paddingVertical: 12, gap: 10 }}>
      <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>
        Cake inspiration
      </Text>
      <Text style={{ fontSize: 13, color: colors.muted }}>
        We can’t load the menu right now. Here are a few of our signature cakes.
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: 12,
        }}
      >
        {items.slice(0, 4).map((cake) => (
          <View key={cake.name} style={{ width: "48%", gap: 5 }}>
            <Image
              source={cake.image}
              contentFit="cover"
              style={{ width: "100%", aspectRatio: 1.17, borderRadius: 14 }}
            />
            <Text
              style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}
            >
              {cake.name}
            </Text>
          </View>
        ))}
      </View>
      <Button variant="outline" size="sm" label="Reload menu" onPress={retry} />
    </View>
  );
}
