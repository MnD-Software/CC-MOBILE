import { useEffect, useState } from "react";
import { FlatList, ScrollView, View, useWindowDimensions } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Typography";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { PinkSimbaPortrait } from "@/features/account/PinkSimba";
import { cachedLiveCatalogueProducts } from "@/features/commerce/catalogue-cache";
import { catalogueKind } from "@/features/commerce/catalogue-kind";
import { plainText, type StoreProduct } from "@/features/commerce/contracts";

// No account, bag, order or saved-design data until the token is validated.
export function RestoreGallery({
  waiting,
  retry,
}: {
  waiting: boolean;
  retry: () => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const card = Math.min(170, Math.round(width * 0.38));
  const [cakes, setCakes] = useState<StoreProduct[]>([]);
  useEffect(() => {
    let active = true;
    void cachedLiveCatalogueProducts({ page: 1, perPage: 72 })
      .then((rows) => {
        if (active)
          setCakes(
            (rows ?? []).filter(
              (p) =>
                !p.payment_test &&
                p.images.length &&
                catalogueKind(p) === "cake",
            ),
          );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <ScrollView
      style={{ width: "100%" }}
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 13,
        paddingVertical: 60,
      }}
    >
      <PinkSimbaPortrait size={76} />
      <Text
        accessibilityRole="header"
        style={{
          fontSize: 22,
          fontWeight: "800",
          color: colors.ink,
          textAlign: "center",
        }}
      >
        Taking a little longer
      </Text>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          fontSize: 14,
          lineHeight: 21,
          color: colors.muted,
          textAlign: "center",
          maxWidth: 300,
        }}
      >
        Your sign-in is saved. We’ll retry automatically when the connection
        returns.
      </Text>
      {waiting ? (
        <Button label="Retry now" onPress={retry} />
      ) : (
        <CakeCityLoader accessibilityLabel="Retrying" size={28} />
      )}
      {cakes.length ? (
        <View style={{ width: "100%", gap: 10, marginTop: 14 }}>
          <Text style={{ fontWeight: "700", fontSize: 15, color: colors.ink }}>
            Cakes saved for offline browsing
          </Text>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={cakes}
            snapToInterval={card + 12}
            decelerationRate="fast"
            initialNumToRender={3}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <View style={{ width: card, gap: 6, marginRight: 12 }}>
                <LoadingImage
                  source={{ uri: item.images[0].src }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  style={{ width: card, height: card, borderRadius: 18 }}
                />
                <Text
                  numberOfLines={2}
                  style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}
                >
                  {plainText(item.name)}
                </Text>
              </View>
            )}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}
