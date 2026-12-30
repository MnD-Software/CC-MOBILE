import { useDeviceTier } from "@/design/device-tier";
import { catalogueKind, catalogueSelectionSize } from "./catalogue-kind";
import { CakeOptionsIcon } from "@/components/ui/CakeOptionsIcon";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useScreenActive } from "@/design/useScreenActive";
import { shouldRememberProduct } from "./recently-viewed";
import { LoadingImage as Image } from "@/components/ui/LoadingImage";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ProductPhotoMotion, PriceMotion, ZoomPhoto } from "./product-motion";
import { Disclosure } from "@/components/ui/Disclosure";
import { useReducedMotion } from "@/design/useReducedMotion";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import {
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  BagButton,
  FavouriteButton,
  Feedback,
  IconButton,
  Screen,
  useToast,
} from "@/components/ui/Commerce";
import { useAuth } from "@/auth/AuthProvider";
import { Skeleton } from "@/components/ui/Skeleton";
import { performHaptic } from "@/design";
import {
  money,
  plainText,
  productPrice,
  selectableVariations,
  variationCartAttributes,
  variationLabel,
  type CakeSelection,
  type StoreProduct,
  type BagLine,
} from "./contracts";
import { CATALOGUE_GC_TIME_MS, CATALOGUE_STALE_TIME_MS, shopApi } from "./api";
import { fetchLiveVariations, liveVariationPrice } from "./store-variations";
import { useBag, usePreferences } from "./store";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { api } from "@/api/client";
import { z } from "zod";
import { storeProductSchema } from "./contracts";
import { rankPairings } from "./pairings";
import { trackCommerceEvent } from "@/observability/commerce-events";
import { contentApi, mediaSource } from "@/features/editorial/content";
import { VideoClip } from "@/features/editorial/VideoClip";
import { confirmedServings } from "@/features/celebrations/planning";
import { ProductFacts } from "@/features/experience/ProductFacts";

function ProductSkeleton() {
  const styles = useThemedStyles(baseStyles);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading cake details"
      style={styles.loading}
    >
      <Skeleton height={370} radius={28} />
      <View style={styles.loadingDetails}>
        <Skeleton width="28%" height={11} radius={6} />
        <Skeleton width="84%" height={27} radius={8} />
        <Skeleton width="38%" height={19} radius={7} />
        <Skeleton width="100%" height={60} radius={18} />
      </View>
    </View>
  );
}

async function livePairings(product: StoreProduct, signal?: AbortSignal) {
  try {
    const result = await api.get<unknown>(
      `/v1/catalogue/products/${product.id}/pairings`,
      { signal },
    );
    const payload = z
      .object({
        products: storeProductSchema.array(),
        curated_ids: z.array(z.number().int().positive()),
      })
      .parse(result);
    return rankPairings(
      product,
      payload.products,
      payload.products.length,
      payload.curated_ids,
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    // Older deployments can still provide live complementary records. A failed
    // search must not discard the other successful searches.
    const results = await Promise.allSettled(
      ["cupcake", "candle", "topper", "balloon", "cake"].map((search) =>
        shopApi.products({ page: 1, perPage: 100, search }, signal),
      ),
    );
    if (signal?.aborted) throw error;
    const successful = results.filter((r) => r.status === "fulfilled");
    if (!successful.length) throw error;
    return rankPairings(
      product,
      successful.flatMap((r) => r.value.data),
      Infinity,
    );
  }
}

export function ProductScreen() {
  const active = useScreenActive();
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  const { id, slug, options, optionsRequest } = useLocalSearchParams<{
    id: string;
    slug?: string;
    options?: string;
    optionsRequest?: string;
  }>();
  const { customer } = useAuth();
  const lookup = slug || id;
  const { width, height } = useWindowDimensions();
  const scrollY = useRef(new Animated.Value(0)).current;
  const tier = useDeviceTier();
  const reduced = useReducedMotion() || tier === "lite";
  const gallery =
    useRef<FlatList<{ id: number; src: string; alt?: string | null }>>(null);
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const addBundle = useBag((state) => state.addBundle);
  const remember = usePreferences((state) => state.view);
  const [activeImage, setActiveImage] = useState(0);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [variationOpen, setVariationOpen] = useState(false);
  const openedOptionsRequest = useRef<string | null>(null);
  const [pairingsReady, setPairingsReady] = useState(false);
  const [selectedPairingIds, setSelectedPairingIds] = useState<number[]>([]);
  const [selectedVariationId, setSelectedVariationId] = useState<number | null>(
    null,
  );
  const viewportWidth = Math.min(
    Math.max(1, width - insets.left - insets.right),
    600,
  );
  const galleryHeight = Math.round(
    Math.min(viewportWidth * 0.86, Math.max(214, height * 0.39)),
  );
  const product = useQuery({
    queryKey: ["product", lookup],
    queryFn: ({ signal }) => shopApi.product(lookup, signal),
    initialData: () => shopApi.cachedProduct(lookup) ?? undefined,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    networkMode: "always",
    refetchOnMount: false,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
  });
  const cake = product.data;
  const editorial = useQuery({
    queryKey: ["product-editorial", cake?.id],
    queryFn: ({ signal }) => contentApi.product(cake!.id, signal),
    enabled: active && !!cake && pairingsReady,
    staleTime: 60_000,
    retry: false,
  });
  const variations = cake ? selectableVariations(cake) : [];
  const variationIds = variations.map((variation) => variation.id);
  const liveVariations = useQuery({
    queryKey: ["product-variations", cake?.id ?? lookup, variationIds],
    queryFn: ({ signal }) => fetchLiveVariations(variationIds, signal),
    enabled: active && variationIds.length > 0,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    retry: 1,
    refetchOnMount: false,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
  });
  const pairings = useQuery({
    queryKey: ["product-pairings", cake?.id ?? lookup, "context-v3"],
    queryFn: ({ signal }) => (cake ? livePairings(cake, signal) : []),
    // Pairings are a secondary merchandising request. Let the first image,
    // price and add-to-bag controls win the network and render budget.
    enabled: active && !!cake && pairingsReady,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    retry: 1,
    refetchOnMount: false,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    setActiveImage(0);
    setPhotoOpen(false);
    setVideoOpen(false);
    setVariationOpen(false);
    setSelectedVariationId(null);
    setSelectedPairingIds([]);
  }, [cake?.slug]);

  useEffect(() => {
    const request = `${lookup}:${optionsRequest ?? "initial"}`;
    if (
      !active ||
      !cake ||
      options !== "1" ||
      openedOptionsRequest.current === request
    )
      return;
    openedOptionsRequest.current = request;
    setVariationOpen(true);
  }, [active, cake?.id, lookup, options, optionsRequest]);

  useEffect(() => {
    if (cake && shouldRememberProduct(active, lookup, cake)) {
      remember(customer?.id ? String(customer.id) : null, cake.slug);
      trackCommerceEvent("product_viewed", {
        product_id: cake.id,
        source: "product_detail",
      });
    }
  }, [active, lookup, cake?.slug, customer?.id, remember]);

  useEffect(() => {
    setPairingsReady(false);
    if (!cake) return;
    const timer = setTimeout(() => setPairingsReady(true), 450);
    return () => clearTimeout(timer);
  }, [cake?.id]);

  useEffect(() => {
    setActiveImage(0);
  }, [viewportWidth]);

  if (!cake) {
    return (
      <Screen title="Cake details" back>
        {product.isFetching || product.isPending ? (
          <ProductSkeleton />
        ) : (
          <Feedback
            error={product.error}
            empty={
              !product.error
                ? "This cake is no longer in today’s collection."
                : undefined
            }
            onRetry={() => void product.refetch()}
          />
        )}
      </Screen>
    );
  }

  const variationById = new Map(
    (liveVariations.data ?? [])
      .filter((variation) => variation.parent === cake.id)
      .map((variation) => [variation.id, variation]),
  );
  const basePrice = productPrice(cake);
  const kind = catalogueKind(cake);
  const showFullPack = kind === "accessory" || kind === "cookie";
  const images = [
    ...cake.images,
    ...(editorial.data?.image_urls ?? [])
      .filter(
        (url) => !cake.images.some((image) => image.src === mediaSource(url)),
      )
      .map((url, index) => ({
        id: -index - 1,
        src: mediaSource(url),
        alt: editorial.data?.photography_notes ?? "Cake City detail photograph",
      })),
  ];
  function selectImage(index: number) {
    if (!images.length) return;
    const next = (index + images.length) % images.length;
    setActiveImage(next);
    gallery.current?.scrollToOffset({
      offset: next * viewportWidth,
      animated: false,
    });
  }
  const description = plainText(
    cake.short_description || cake.description,
  ).trim();
  const customCake = cake.categories.some(
    (c) =>
      c.id === 123 ||
      /custom(?:ised|ized)?[\s_-]*cakes?/i.test(c.name + " " + c.slug),
  );
  const prepHours = customCake
    ? Math.max(24, editorial.data?.preparation_hours ?? 0)
    : editorial.data?.preparation_hours;
  const facts = [
    {
      icon: "ice-cream-outline",
      label: "Flavour",
      value: editorial.data?.flavour,
    },
    {
      icon: "people-outline",
      label: "Servings",
      value: editorial.data?.servings || confirmedServings(cake),
    },
    {
      icon: "time-outline",
      label: "Preparation",
      value:
        prepHours == null
          ? null
          : prepHours === 0
            ? "Check branch availability"
            : prepHours + " " + (prepHours === 1 ? "hour" : "hours"),
    },
  ] as const;
  const optionGroups = cake.attributes.filter(
    (attribute) => attribute.terms.length > 0,
  );
  const selectedVariation = variations.find(
    (variation) => variation.id === selectedVariationId,
  );
  const variationRequired =
    cake.type === "variable" || cake.variations.length > 0;
  const selectedVariationLabel = selectedVariation
    ? variationLabel(cake, selectedVariation)
    : null;
  const selectedLiveVariation = selectedVariation
    ? variationById.get(selectedVariation.id)
    : undefined;
  const selectedVariationPrice = selectedLiveVariation
    ? liveVariationPrice(selectedLiveVariation)
    : null;
  // A variable parent price is a live starting price, not the price of an
  // unselected combination. Never put it in the bag or label it as selected.
  const price = variationRequired ? selectedVariationPrice : basePrice;
  const selectedPairings = (pairings.data ?? [])
    .map((entry) => entry.product)
    .filter(
      (item) =>
        selectedPairingIds.includes(item.id) &&
        item.type === "simple" &&
        !item.variations.length &&
        item.is_in_stock &&
        item.is_purchasable &&
        productPrice(item) !== null,
    );
  const combinedPrice =
    price === null
      ? null
      : price +
        selectedPairings.reduce((sum, item) => sum + productPrice(item)!, 0);
  const priceText =
    price !== null
      ? money(combinedPrice!)
      : variationRequired && !selectedVariation && basePrice !== null
        ? `From ${money(basePrice)}`
        : selectedVariation && liveVariations.isFetching
          ? "Checking price…"
          : variationRequired
            ? "Price unavailable"
            : "Price on request";
  const priceCaption =
    selectedPairings.length && price !== null
      ? "CAKE + EXTRAS"
      : price !== null
        ? variationRequired
          ? "YOUR SELECTION"
          : "PRICE"
        : variationRequired && !selectedVariation
          ? "STARTING FROM"
          : "PRICE CHECK";
  const needsVariationChoice = variationRequired && !selectedVariation;
  const needsVariationPrice =
    variationRequired && !!selectedVariation && price === null;
  const canAddToBag =
    (!variationRequired ||
      (!!selectedVariation &&
        !!selectedLiveVariation &&
        selectedLiveVariation.is_in_stock &&
        selectedLiveVariation.is_purchasable)) &&
    cake.is_in_stock &&
    cake.is_purchasable &&
    price !== null;
  const size: CakeSelection["size"] = catalogueSelectionSize(
    cake,
    selectedVariationLabel,
  );
  const orderCake = cake;
  const canChooseVariation = variationRequired && variations.length > 0;
  const actionDisabled = !canAddToBag && !canChooseVariation;
  const addButtonLabel = canAddToBag
    ? "Add to bag"
    : needsVariationChoice
      ? "Choose option"
      : needsVariationPrice
        ? "Check price"
        : "Unavailable";
  const buyButtonLabel = canAddToBag
    ? "Buy now"
    : needsVariationChoice
      ? "Choose option"
      : needsVariationPrice
        ? "Check price"
        : "Unavailable";

  function addCake(openBag = false) {
    if (!canAddToBag || price === null) return;
    const bundle: BagLine[] = [
      {
        key: "",
        product_id: orderCake.id,
        slug: orderCake.slug,
        name: selectedVariationLabel
          ? `${plainText(orderCake.name)} · ${selectedVariationLabel}`
          : plainText(orderCake.name),
        image: orderCake.images[0]?.src ?? null,
        price,
        quantity: 1,
        selection: {
          size,
          message: "",
          add_ons: [],
          variation_id: selectedVariation?.id,
          variation_attributes: selectedVariation
            ? variationCartAttributes(orderCake, selectedVariation)
            : undefined,
        },
      },
    ];
    for (const pairing of selectedPairings) {
      bundle.push({
        key: "",
        product_id: pairing.id,
        slug: pairing.slug,
        name: plainText(pairing.name),
        image: pairing.images[0]?.src ?? null,
        price: productPrice(pairing)!,
        quantity: 1,
        selection: {
          size: catalogueSelectionSize(pairing),
          message: "",
          add_ons: [],
        },
      });
    }
    if (!addBundle(bundle)) {
      toast(
        "Your bag is at its item limit. Remove an item or reduce its quantity, then add this cake and extras together.",
      );
      return;
    }
    void performHaptic("addToCart");
    setVariationOpen(false);
    toast(
      selectedPairings.length
        ? "Cake and selected extras added to your bag."
        : "Added to your bag.",
    );
    if (openBag) router.push("/cart");
  }

  function chooseVariation() {
    if (!canChooseVariation) return;
    setVariationOpen(true);
    if (liveVariations.isError) void liveVariations.refetch();
  }

  function addOrChoose(openBag = false) {
    if (canAddToBag) {
      addCake(openBag);
      return;
    }
    chooseVariation();
  }

  async function shareCake() {
    const path = `p/${encodeURIComponent(String(orderCake.id))}`;
    const url =
      Platform.OS === "web" && typeof window !== "undefined"
        ? new URL(path, window.location.origin).href
        : "cakecity://" + path;
    try {
      await Share.share({
        title: plainText(orderCake.name),
        message: `${plainText(orderCake.name)} · Cake City${Platform.OS === "ios" ? "" : "\n" + url}`,
        ...(Platform.OS === "ios" ? { url } : {}),
      });
    } catch {
      toast("This cake could not be shared right now.");
    }
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.page}>
      <View style={styles.layout}>
        <Modal
          visible={photoOpen}
          transparent={false}
          animationType="fade"
          onRequestClose={() => setPhotoOpen(false)}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <View
              style={{
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ color: colors.ink }}>
                Photo {activeImage + 1} of {images.length}
              </Text>
              <IconButton
                name="close"
                label="Close photo"
                onPress={() => setPhotoOpen(false)}
              />
            </View>
            {images[activeImage] ? (
              <ZoomPhoto
                key={images[activeImage].src}
                src={images[activeImage].src}
                alt={images[activeImage].alt || plainText(cake.name)}
              />
            ) : null}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                padding: 16,
              }}
            >
              <IconButton
                name="arrow-back"
                label="Previous photo"
                onPress={() => selectImage(activeImage - 1)}
              />
              <Text
                style={{ color: colors.muted, flex: 1, paddingHorizontal: 12 }}
              >
                {images[activeImage]?.alt}
              </Text>
              <IconButton
                name="arrow-forward"
                label="Next photo"
                onPress={() => selectImage(activeImage + 1)}
              />
            </View>
          </SafeAreaView>
        </Modal>
        <Animated.ScrollView
          directionalLockEnabled
          scrollEventThrottle={16}
          onScroll={
            reduced
              ? undefined
              : Animated.event(
                  [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                  { useNativeDriver: Platform.OS !== "web" },
                )
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 18 }}
        >
          <View style={[styles.gallery, { width: viewportWidth }]}>
            <Animated.View
              style={{
                transform: reduced
                  ? []
                  : [
                      {
                        translateY: scrollY.interpolate({
                          inputRange: [-galleryHeight, 0, galleryHeight],
                          outputRange: [
                            -galleryHeight / 2,
                            0,
                            galleryHeight * 0.19,
                          ],
                          extrapolate: "clamp",
                        }),
                      },
                      {
                        scale: scrollY.interpolate({
                          inputRange: [-galleryHeight, 0],
                          outputRange: [2, 1],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
              }}
            >
              <ProductPhotoMotion
                id={cake.id}
                width={viewportWidth}
                height={galleryHeight}
                top={insets.top}
              >
                <FlatList
                  ref={gallery}
                  directionalLockEnabled
                  key={`${cake.id}:${viewportWidth}`}
                  data={images}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  initialNumToRender={1}
                  maxToRenderPerBatch={1}
                  windowSize={3}
                  getItemLayout={(_, index) => ({
                    index,
                    length: viewportWidth,
                    offset: viewportWidth * index,
                  })}
                  keyExtractor={(image) => String(image.id)}
                  onMomentumScrollEnd={({ nativeEvent }) =>
                    setActiveImage(
                      Math.max(
                        0,
                        Math.min(
                          images.length - 1,
                          Math.round(
                            nativeEvent.contentOffset.x / viewportWidth,
                          ),
                        ),
                      ),
                    )
                  }
                  renderItem={({ item: image, index }) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`View photo ${index + 1} of ${images.length}`}
                      onPress={() => {
                        setActiveImage(index);
                        setPhotoOpen(true);
                      }}
                    >
                      <Image
                        source={{ uri: image.src }}
                        enforceEarlyResizing={false}
                        cachePolicy="memory-disk"
                        contentFit={showFullPack ? "contain" : "cover"}
                        contentPosition="center"
                        recyclingKey={`${cake.id}:${image.id}:${image.src}`}
                        transition={index === 0 ? 0 : 100}
                        style={{
                          width: viewportWidth,
                          height: galleryHeight,
                        }}
                      />
                    </Pressable>
                  )}
                  ListEmptyComponent={
                    <View
                      style={[
                        styles.imageFallback,
                        { width: viewportWidth, height: galleryHeight },
                      ]}
                    >
                      <Ionicons
                        name="image-outline"
                        size={44}
                        color={colors.cocoa}
                      />
                      <Text style={styles.imageFallbackText}>
                        Photography coming soon
                      </Text>
                    </View>
                  }
                />
              </ProductPhotoMotion>
            </Animated.View>
            <View style={styles.galleryHeader}>
              <View
                style={[
                  styles.galleryActions,
                  { justifyContent: "flex-start" },
                ]}
              >
                <IconButton
                  name="arrow-back"
                  label="Go back"
                  plain
                  onPress={() =>
                    router.canGoBack()
                      ? router.back()
                      : router.replace("/(tabs)/shop")
                  }
                />
                <IconButton
                  name="share-outline"
                  label={`Share ${plainText(orderCake.name)}`}
                  plain
                  onPress={() => void shareCake()}
                />
              </View>
              <NeonDiyShortcut />
              <View style={styles.galleryActions}>
                <FavouriteButton product={cake} />
                <BagButton />
              </View>
            </View>
            {images.length > 1 ? (
              <View style={styles.dots}>
                {images.map((image, index) => (
                  <View
                    key={image.id}
                    style={[
                      styles.dot,
                      index === activeImage && styles.dotActive,
                    ]}
                  />
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.details}>
            {images.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
              >
                {images.map((image, index) => (
                  <Pressable
                    key={image.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Enlarge photo ${index + 1}`}
                    onPress={() => {
                      selectImage(index);
                      setPhotoOpen(true);
                    }}
                  >
                    <Image
                      source={{ uri: image.src }}
                      cachePolicy="memory-disk"
                      contentFit="cover"
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: 12,
                        borderWidth:
                          index === activeImage
                            ? 1.5
                            : StyleSheet.hairlineWidth,
                        borderColor:
                          index === activeImage
                            ? colors.brandStrong
                            : colors.border,
                      }}
                    />
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <View style={styles.topline}>
              <Text style={styles.kicker}>
                {cake.on_sale
                  ? "SPECIAL PRICE"
                  : plainText(
                      cake.categories[0]?.name || "Cake City",
                    ).toUpperCase()}
              </Text>
              {cake.is_in_stock && cake.order_mode !== "made_to_order" ? (
                <View style={styles.stock}>
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color={colors.success}
                  />
                  <Text style={styles.stockText}>In stock</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.nameRow}>
              <Text accessibilityRole="header" style={styles.title}>
                {plainText(cake.name)}
              </Text>
              <PriceMotion value={priceText}>
                <Text style={styles.price}>{priceText}</Text>
              </PriceMotion>
            </View>
            {facts.some((fact) => !!fact.value) && (
              <View style={styles.facts}>
                {facts
                  .filter((fact) => !!fact.value)
                  .map((fact, index) => (
                    <View
                      key={fact.label}
                      style={[
                        styles.factRow,
                        index > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={fact.icon}
                        size={17}
                        color={colors.brandStrong}
                      />
                      <Text style={{ fontSize: 13, color: colors.muted }}>
                        {fact.label}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          lineHeight: 18,
                          fontWeight: "600",
                          flex: 1,
                          textAlign: "right",
                          color: colors.ink,
                        }}
                      >
                        {fact.value}
                      </Text>
                    </View>
                  ))}
              </View>
            )}
            {editorial.data?.video_url ? (
              videoOpen ? (
                <VideoClip url={editorial.data.video_url} />
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setVideoOpen(true)}
                  style={{
                    minHeight: 48,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Ionicons
                    name="play-circle"
                    color={colors.brandStrong}
                    size={24}
                  />
                  <Text
                    style={{ color: colors.brandStrong, fontWeight: "700" }}
                  >
                    A closer look at this cake
                  </Text>
                </Pressable>
              )
            ) : null}

            {cake.review_count > 0 ? (
              <View style={styles.rating}>
                <Ionicons name="star" size={14} color={colors.sunshine} />
                <Text style={styles.ratingText}>
                  {cake.average_rating} · {cake.review_count} reviews
                </Text>
              </View>
            ) : null}

            {variationRequired && !variations.length ? (
              <View style={styles.variationUnavailable}>
                <Ionicons
                  color={colors.brandStrong}
                  name="alert-circle-outline"
                  size={20}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionLabel}>Options unavailable</Text>
                  <Text style={styles.variationHint}>
                    Cake City has not published a selectable combination for
                    this cake yet.
                  </Text>
                </View>
                {variationRequired &&
                variations.length > 1 &&
                variations.length <= 6 &&
                !liveVariations.isError ? (
                  <ScrollView
                    horizontal
                    directionalLockEnabled
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {variations.map((option) => {
                      const live = variationById.get(option.id);
                      const amount = live ? liveVariationPrice(live) : null;
                      const selected = option.id === selectedVariationId;
                      const disabled =
                        !live?.is_in_stock ||
                        !live.is_purchasable ||
                        amount === null ||
                        liveVariations.isFetching;
                      return (
                        <Pressable
                          key={option.id}
                          disabled={disabled}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected, disabled }}
                          onPress={() => setSelectedVariationId(option.id)}
                          style={({ pressed }) => ({
                            minHeight: 46,
                            justifyContent: "center",
                            paddingVertical: 6,
                            paddingHorizontal: 13,
                            borderRadius: 15,
                            borderWidth: 1,
                            borderColor: selected
                              ? colors.brandStrong
                              : colors.border,
                            backgroundColor:
                              selected || pressed
                                ? colors.brandLight
                                : colors.surface,
                            opacity: disabled ? 0.65 : 1,
                          })}
                        >
                          <Text
                            style={{
                              fontWeight: "700",
                              fontSize: 13,
                              color: selected ? colors.brandStrong : colors.ink,
                            }}
                          >
                            {variationLabel(cake, option)}
                          </Text>
                          <Text style={{ fontSize: 12, color: colors.muted }}>
                            {liveVariations.isFetching
                              ? "Checking…"
                              : disabled || amount === null
                                ? "Unavailable"
                                : money(amount)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Refresh cake options"
                  onPress={() => void product.refetch()}
                  style={({ pressed }) => [
                    styles.retryVariationButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.retryVariationText}>Refresh</Text>
                </Pressable>
              </View>
            ) : null}

            {variations.length ? (
              <View style={styles.variationGroup}>
                <View style={styles.variationHeading}>
                  <Text style={styles.optionLabel}>Size & options</Text>
                  {selectedVariation ? (
                    <Ionicons
                      color={colors.success}
                      name="checkmark-circle"
                      size={19}
                    />
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: variationOpen }}
                  aria-expanded={variationOpen}
                  accessibilityLabel="Choose a cake variation"
                  onPress={() => setVariationOpen((open) => !open)}
                  style={({ pressed }) => [
                    styles.variationTrigger,
                    variationOpen && styles.variationTriggerOpen,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.variationValue}>
                      {selectedVariationLabel ?? "Select a size or finish"}
                    </Text>
                    <Text style={styles.variationSubtext}>
                      {selectedVariation
                        ? price !== null
                          ? money(price)
                          : liveVariations.isFetching
                            ? "Checking price…"
                            : "Price not confirmed. Choose another option or retry."
                        : liveVariations.isFetching
                          ? "Loading prices…"
                          : `${variations.length} options`}
                    </Text>
                  </View>
                  <Ionicons
                    color={colors.brandStrong}
                    name={variationOpen ? "chevron-up" : "chevron-down"}
                    size={19}
                  />
                </Pressable>
                {liveVariations.isError ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Retry loading option prices"
                    onPress={() => void liveVariations.refetch()}
                    style={({ pressed }) => [
                      styles.variationRetry,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      color={colors.brandStrong}
                      name="refresh-outline"
                      size={15}
                    />
                    <Text style={styles.variationRetryText}>
                      Couldn’t confirm prices. Retry
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <BottomSheet
              slideFromBottom
              visible={variationOpen}
              title="Choose options"
              onClose={() => setVariationOpen(false)}
              footer={
                <View style={{ gap: 8 }}>
                  {selectedVariationLabel ? (
                    <Text
                      style={{
                        color: colors.ink,
                        fontSize: 14,
                        lineHeight: 20,
                        fontWeight: "600",
                      }}
                    >
                      {selectedVariationLabel}
                    </Text>
                  ) : null}
                  <Button
                    label={
                      canAddToBag
                        ? `Add to bag · ${money(price!)}`
                        : "Select an available option"
                    }
                    disabled={
                      !canAddToBag ||
                      (variationRequired && liveVariations.isFetching)
                    }
                    onPress={() => addCake()}
                  />
                </View>
              }
            >
              <View style={{ gap: 8 }}>
                <View style={{ gap: 4, paddingBottom: 6 }}>
                  <Text
                    style={{
                      fontSize: 19,
                      fontWeight: "700",
                      lineHeight: 24,
                      color: colors.ink,
                    }}
                  >
                    {plainText(cake.name)}
                  </Text>
                  {variationRequired ? (
                    <Text style={{ fontSize: 13, color: colors.muted }}>
                      Select a size and finish
                    </Text>
                  ) : null}
                </View>
                {variationRequired && liveVariations.isError ? (
                  <Feedback
                    error={liveVariations.error}
                    onRetry={() => void liveVariations.refetch()}
                  />
                ) : null}
                {(variationRequired ? variations : []).map((variation) => {
                  const label = variationLabel(cake, variation);
                  const selected = variation.id === selectedVariationId;
                  const liveVariation = variationById.get(variation.id);
                  const optionPrice = liveVariation
                    ? liveVariationPrice(liveVariation)
                    : null;
                  const unavailable =
                    !liveVariation ||
                    !liveVariation.is_in_stock ||
                    !liveVariation.is_purchasable ||
                    optionPrice === null ||
                    liveVariations.isFetching;
                  const priceCopy = liveVariations.isFetching
                    ? "Checking price"
                    : optionPrice !== null
                      ? money(optionPrice)
                      : "Unavailable";
                  return (
                    <Pressable
                      key={variation.id}
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: selected,
                        disabled: unavailable,
                      }}
                      aria-checked={selected}
                      aria-selected={selected}
                      aria-disabled={unavailable}
                      accessibilityLabel={`${label}. ${priceCopy}`}
                      disabled={unavailable}
                      onPress={() => {
                        setSelectedVariationId(variation.id);
                      }}
                      style={({ pressed }) => [
                        styles.variationOption,
                        selected && styles.variationOptionSelected,
                        unavailable && styles.variationOptionUnavailable,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[styles.radio, selected && styles.radioSelected]}
                      >
                        {selected ? <View style={styles.radioDot} /> : null}
                      </View>
                      <View style={styles.variationOptionCopy}>
                        <Text
                          style={[
                            styles.variationOptionText,
                            unavailable && { color: colors.muted },
                          ]}
                        >
                          {label}
                        </Text>
                        <Text
                          style={[
                            styles.variationOptionPrice,
                            unavailable &&
                              styles.variationOptionPriceUnavailable,
                          ]}
                        >
                          {priceCopy}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </BottomSheet>

            {optionGroups
              .filter((attribute) => !attribute.has_variations)
              .map((attribute) => (
                <View key={attribute.id} style={styles.optionGroup}>
                  <Text style={styles.optionLabel}>
                    {plainText(attribute.name)}
                  </Text>
                  <View style={styles.options}>
                    {attribute.terms.slice(0, 8).map((term) => (
                      <View key={term.id} style={styles.option}>
                        <Text style={styles.optionText}>
                          {plainText(term.name)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}

            {description ? (
              <Disclosure title="About this cake" closeOnChange={cake.id}>
                <Text style={styles.description}>{description}</Text>
              </Disclosure>
            ) : null}
            <ProductFacts productId={cake.id} />

            {pairings.isError ? (
              <View style={styles.pairingGroup}>
                <Text style={styles.pairingCopy}>Extras could not load.</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void pairings.refetch()}
                >
                  <Text style={styles.pairingTitle}>Try pairings again</Text>
                </Pressable>
              </View>
            ) : null}
            {pairings.data?.length ? (
              <View style={styles.pairingGroup}>
                <View style={styles.pairingHeading}>
                  <View>
                    <Text style={styles.pairingTitle}>Pair it with</Text>
                    <Text style={styles.pairingCopy}>
                      Select extras to add with your cake. The total updates
                      below.
                    </Text>
                  </View>
                  <Ionicons
                    color={colors.brandStrong}
                    name="sparkles-outline"
                    size={19}
                  />
                </View>
                <ScrollView
                  horizontal
                  directionalLockEnabled
                  decelerationRate="fast"
                  snapToInterval={120}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pairingRail}
                >
                  {pairings.data.map(({ product: pairing, reason }) => {
                    const pairingPrice = productPrice(pairing);
                    const pairingImage = pairing.images[0]?.src;
                    const selectable =
                      pairing.type === "simple" &&
                      !pairing.variations.length &&
                      pairingPrice !== null &&
                      pairing.is_in_stock &&
                      pairing.is_purchasable;
                    const selected = selectedPairings.some(
                      (item) => item.id === pairing.id,
                    );
                    return (
                      <Pressable
                        key={pairing.id}
                        accessibilityHint={
                          selectable
                            ? "Select or remove this extra from your cake purchase"
                            : "Opens this item to choose its options"
                        }
                        accessibilityState={{ selected }}
                        aria-selected={selected}
                        accessibilityLabel={`${plainText(pairing.name)}. ${
                          pairingPrice === null
                            ? "Price on request"
                            : money(pairingPrice)
                        }`}
                        accessibilityRole="button"
                        onPress={() => {
                          if (selectable) {
                            setSelectedPairingIds((ids) =>
                              ids.includes(pairing.id)
                                ? ids.filter((id) => id !== pairing.id)
                                : [...ids, pairing.id],
                            );
                            return;
                          }
                          router.push({
                            pathname: "/product/[id]",
                            params: {
                              id: String(pairing.id),
                              slug: pairing.slug,
                            },
                          });
                        }}
                        style={({ pressed }) => [
                          styles.pairingCard,
                          selected && {
                            borderColor: colors.brandStrong,
                            backgroundColor: colors.brandLight,
                          },
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.pairingImageFrame}>
                          {pairingImage ? (
                            <Image
                              cachePolicy="memory-disk"
                              contentFit="cover"
                              contentPosition="center"
                              recyclingKey={`${pairing.id}:${pairingImage}`}
                              source={{ uri: pairingImage }}
                              style={styles.pairingImage}
                              transition={100}
                            />
                          ) : (
                            <Ionicons
                              color={colors.muted}
                              name="gift-outline"
                              size={24}
                            />
                          )}
                        </View>
                        <Text numberOfLines={2} style={styles.pairingName}>
                          {plainText(pairing.name)}
                        </Text>
                        <Text numberOfLines={2} style={styles.pairingCopy}>
                          {reason}
                        </Text>
                        <Text style={styles.pairingPrice}>
                          {pairingPrice === null
                            ? "View item"
                            : money(pairingPrice)}
                        </Text>
                        <Text
                          style={{
                            color: colors.brandStrong,
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          {selected
                            ? "✓ Selected"
                            : selectable
                              ? "+ Add with cake"
                              : "Choose options"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>
        </Animated.ScrollView>

        <View
          style={[
            styles.footer,
            {
              marginBottom:
                insets.bottom + (Platform.OS === "android" ? 88 : 78),
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
        >
          <View style={styles.footerPrice}>
            <Text style={styles.footerLabel}>{priceCaption}</Text>
            <PriceMotion value={priceText}>
              <Text numberOfLines={1} style={styles.footerValue}>
                {priceText}
              </Text>
            </PriceMotion>
          </View>
          {canAddToBag ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                canAddToBag ? "Add one cake to bag" : "Choose a cake variation"
              }
              disabled={actionDisabled}
              onPress={() => addOrChoose(false)}
              style={({ pressed }) => [
                styles.addToBagButton,
                actionDisabled && styles.actionDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="bag-add-outline"
                size={18}
                color={colors.brandStrong}
              />
              <Text style={styles.addToBagText}>{addButtonLabel}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              canAddToBag ? "Buy this cake" : "Choose cake options"
            }
            disabled={actionDisabled}
            onPress={() => addOrChoose(true)}
            style={({ pressed }) => [
              styles.purchaseButton,
              actionDisabled && styles.purchaseButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.purchaseButtonText}>{buyButtonLabel}</Text>
            {canAddToBag ? (
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            ) : (
              <CakeOptionsIcon images={cake.images} />
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: tokens.color.background },
  layout: { flex: 1, backgroundColor: tokens.color.background },
  gallery: {
    maxWidth: 600,
    alignSelf: "center",
    overflow: "hidden",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
    backgroundColor: tokens.color.surfaceTint,
  },
  galleryHeader: {
    position: "absolute",
    top: 12,
    left: 14,
    right: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  galleryActions: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 3,
  },
  imageFallback: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: tokens.color.surfaceTint,
  },
  imageFallbackText: { color: tokens.color.cocoa, fontSize: 13 },
  dots: {
    position: "absolute",
    bottom: 28,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: tokens.color.borderStrong,
  },
  dotActive: { width: 20, backgroundColor: tokens.color.brandStrong },
  details: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    marginTop: -14,
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 17,
    paddingBottom: 22,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: tokens.color.background,
    shadowColor: "#260F1B",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  facts: {
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: tokens.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.color.border,
    ...tokens.shadow.subtle,
  },
  factRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
  },
  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: 12,
    rowGap: 4,
  },
  topline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  kicker: {
    flexShrink: 1,
    color: tokens.color.brandStrong,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.15,
  },
  stock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: tokens.color.successLight,
  },
  stockText: { color: tokens.color.success, fontSize: 11, fontWeight: "700" },
  title: {
    color: tokens.color.ink,
    flexGrow: 1,
    flexBasis: 175,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "700",
    letterSpacing: -0.55,
  },
  price: {
    color: tokens.color.brandStrong,
    fontSize: 18,
    lineHeight: 24,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
  rating: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: -7 },
  ratingText: { color: tokens.color.muted, fontSize: 12, fontWeight: "600" },
  optionGroup: { gap: 8 },
  optionLabel: {
    color: tokens.color.ink,
    fontSize: 13,
    fontWeight: "800",
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  optionText: { color: tokens.color.cocoa, fontSize: 12, fontWeight: "600" },
  variationGroup: { gap: 9 },
  variationUnavailable: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: 17,
    backgroundColor: tokens.color.brandLight,
  },
  retryVariationButton: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: tokens.color.surface,
  },
  retryVariationText: {
    color: tokens.color.brandStrong,
    fontSize: 11,
    fontWeight: "800",
  },
  variationHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  variationHint: {
    marginTop: 2,
    color: tokens.color.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  variationTrigger: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surfaceRaised,
    ...tokens.shadow.subtle,
  },
  variationTriggerOpen: {
    borderColor: tokens.color.brandStrong,
    backgroundColor: tokens.color.brandLight,
  },
  variationValue: {
    color: tokens.color.ink,
    fontSize: 13.5,
    fontWeight: "800",
  },
  variationSubtext: {
    marginTop: 2,
    color: tokens.color.muted,
    fontSize: 10.5,
    lineHeight: 14,
  },
  variationRetry: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  variationRetryText: {
    color: tokens.color.brandStrong,
    fontSize: 11,
    fontWeight: "700",
  },
  variationOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  variationOptionSelected: {
    backgroundColor: tokens.color.brandLight,
    borderColor: tokens.color.brandStrong,
  },
  variationOptionUnavailable: {
    backgroundColor: tokens.color.surfaceRaised,
    borderColor: tokens.color.border,
  },
  variationOptionCopy: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 4,
  },
  variationOptionText: {
    flexGrow: 1,
    flexBasis: 126,
    color: tokens.color.ink,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
  },
  variationOptionPrice: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    color: tokens.color.brandStrong,
    fontVariant: ["tabular-nums"],
  },
  variationOptionPriceUnavailable: {
    color: tokens.color.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  radio: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: tokens.color.mutedSoft,
    backgroundColor: tokens.color.surface,
  },
  radioSelected: { borderColor: tokens.color.brandStrong },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: tokens.color.brandStrong,
  },
  description: { color: tokens.color.muted, fontSize: 14, lineHeight: 21 },
  pairingGroup: { gap: 10, paddingTop: 3 },
  pairingHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pairingTitle: { color: tokens.color.ink, fontSize: 15, fontWeight: "800" },
  pairingCopy: {
    marginTop: 2,
    color: tokens.color.muted,
    fontSize: 11.5,
  },
  pairingRail: { gap: 10, paddingRight: 4 },
  pairingCard: {
    width: 110,
    gap: 4,
    padding: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  pairingImageFrame: {
    width: "100%",
    height: 72,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 11,
    backgroundColor: tokens.color.surfaceTint,
  },
  pairingImage: { width: "100%", height: "100%" },
  pairingName: {
    color: tokens.color.cocoa,
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "800",
  },
  pairingPrice: {
    color: tokens.color.brandStrong,
    fontSize: 10.5,
    fontWeight: "900",
  },
  footer: {
    width: "94%",
    maxWidth: 600,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 8,
    borderRadius: 24,
  },
  footerPrice: { minWidth: 66, flexShrink: 1, gap: 2 },
  footerLabel: {
    color: tokens.color.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  footerValue: { color: tokens.color.ink, fontSize: 14, fontWeight: "800" },
  addToBagButton: {
    minWidth: 92,
    minHeight: Platform.OS === "android" ? 48 : 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: tokens.color.borderStrong,
    backgroundColor: tokens.color.brandLight,
  },
  addToBagText: {
    color: tokens.color.brandStrong,
    fontSize: 12,
    fontWeight: "800",
  },
  actionDisabled: { opacity: 0.52 },
  purchaseButton: {
    flex: 1,
    minHeight: Platform.OS === "android" ? 48 : 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 17,
    backgroundColor: tokens.color.action,
  },
  purchaseButtonDisabled: { opacity: 0.52 },
  purchaseButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  loading: { flex: 1, gap: 0 },
  loadingDetails: { gap: 15, padding: 20 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
});
import { NeonDiyShortcut } from "@/components/storefront/NeonDiyShortcut";
