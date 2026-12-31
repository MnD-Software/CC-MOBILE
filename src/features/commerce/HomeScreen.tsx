import { usePlanPrices } from "./usePlanPrices";
import { rankedMatches } from "./plan-match";
import { useCakePlan } from "./cake-plan";
import { discoveryHome } from "../experience/ExperienceScreen";
import { storeProductSchema } from "./contracts";
import { SimbaSlide, schoolPartyPhoto } from "@/features/editorial/SimbaSlide";
import { SignatureIdeas } from "./CakeIdeas";
import {
  ValentineSeason,
  useValentines,
  useHomeContent,
} from "@/features/editorial/ValentineSeason";
import {
  ValentineSlide,
  Invitation,
  RecipientTabs,
  useInvitation,
} from "@/features/editorial/ValentineEdit";
import { mediaSource } from "@/features/editorial/content";
import type { Valentine } from "@/features/editorial/valentine-season";
import { isPinkSimbaPackage } from "./catalogue-kind";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";
import { homeLayout, occasionGap, collectionGap } from "./home-layout";
import { HomeWelcome } from "./HomeWelcome";
import { PromotionsShelf } from "./PromotionsShelf";
import Motion, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { RecentlyViewedCakes } from "./RecentlyViewedCakes";
import {
  cachedLiveCatalogueProducts,
  recentCatalogueProducts,
} from "./catalogue-cache";
import { useHomeOrders } from "./useHomeOrders";
import { appMedia } from "./app-media";
import { HeaderActions } from "@/components/storefront/HeaderActions";
import { ActiveOrderCard } from "./ActiveOrderCard";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CampaignStories } from "@/features/editorial/CampaignStories";
import { Image } from "expo-image";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import {
  CommerceBrowseHeader,
  Feedback,
  ProductTile,
  Screen,
} from "@/components/ui/Commerce";
import { useDeviceTier, checkScrollPerformance } from "@/design/device-tier";
import { Skeleton, SkeletonHandoff } from "@/components/ui/Skeleton";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { CATALOGUE_GC_TIME_MS, CATALOGUE_STALE_TIME_MS, shopApi } from "./api";
import { homeCollections } from "./collection-artwork";
import { HomeSearchBar } from "./HomeSearchBar";
import { money, plainText, productPrice, type StoreProduct } from "./contracts";
import { usePreferences } from "./store";
import {
  carouselProductTitle,
  carouselPosition,
  loopPages,
  dealCarouselProducts,
  isDealsAndSteals,
} from "./home-catalogue";

// Zustand requires a stable snapshot when there is no account history.
const EMPTY_RECENT_SLUGS: readonly string[] = [];

type CarouselItem =
  | { id: string; kind: "valentine"; entry: Valentine }
  | { id: string; kind: "deal"; product: StoreProduct }
  | { id: "pink-simba"; kind: "simba"; product?: StoreProduct };

type OccasionIdea = {
  id: string;
  title: string;
  query: string;
  image: string | number;
  tint: string;
  /**
   * The title shown by Shop after a compact occasion tile is selected. This
   * may be more descriptive than the compact rail label without changing the
   * live search that supplies the products.
   */
  department?: string;
};

/**
 * Compact navigation imagery sourced from Cake City media. These are not
 * product records, prices, or stock fallbacks: each tap opens a live Shop
 * query for the selected occasion.
 */
const occasionIdeas: readonly OccasionIdea[] = [
  {
    id: "pink-simba",
    title: "Pink Simba",
    query: "pink simba",
    image: schoolPartyPhoto,
    tint: "#FFF0F8",
  },
  {
    id: "birthday",
    title: "Birthday",
    query: "birthday",
    image: appMedia(
      "https://cakecity.co.ke/wp-content/uploads/2025/08/SPONGEBOB-1-300x300.avif",
    ),
    tint: "#FFF0F8",
  },
  {
    id: "wedding",
    title: "Wedding",
    query: "wedding",
    image: appMedia(
      "https://i0.wp.com/cakecity.co.ke/wp-content/uploads/2025/02/WhatsApp-Image-2026-04-02-at-12.40.45-Edit-with-AI.jpg-1.webp?fit=360%2C360&ssl=1",
    ),
    tint: "#F7F3FF",
  },
  {
    id: "baby-shower",
    title: "Baby shower",
    query: "baby shower",
    image: appMedia(
      "https://cakecity.co.ke/wp-content/uploads/2025/08/BSHOWER-12-300x300.avif",
    ),
    tint: "#EAF8FE",
  },
  {
    id: "anniversary",
    title: "Anniversary",
    // The public catalogue does not return a reliable generic anniversary
    // search. This is a verified live Cake City product search for a romantic
    // floral cake, rather than silently substituting generic wedding results.
    query: "romantic red floral",
    department: "Anniversary cakes",
    image: appMedia(
      "https://cakecity.co.ke/wp-content/uploads/2025/08/FLORAL-27.avif",
    ),
    tint: "#FFF5F7",
  },
  {
    id: "graduation",
    title: "Graduation",
    query: "graduation",
    image: appMedia(
      "https://cakecity.co.ke/wp-content/uploads/2025/08/GRAD-4-300x300.avif",
    ),
    tint: "#FFF6DF",
  },
];

type OccasionProps = {
  layout: ReturnType<typeof homeLayout>;
  openSimba: () => void;
  expanded: boolean;
  onToggle: () => void;
};

function HomeSkeleton({ occasions }: { occasions: OccasionProps }) {
  const { layout } = occasions;
  const styles = useThemedStyles(baseStyles);
  return (
    <View
      accessibilityLabel="Loading today’s Cake City collection"
      accessibilityRole="progressbar"
      style={styles.loading}
    >
      <Skeleton height={layout.heroHeight} radius={20} />
      <OccasionRail {...occasions} />
      <CollectionGrid cardWidth={layout.collectionCardWidth} />
      <View style={styles.skeletonRail}>
        <Skeleton height={205} radius={22} width={layout.productCardWidth} />
        <Skeleton height={205} radius={22} width={layout.productCardWidth} />
      </View>
    </View>
  );
}

export function HomeScreen() {
  return (
    <ValentineSeason>
      <HomeContent />
    </ValentineSeason>
  );
}

function HomeContent() {
  const valentines = useValentines();
  const seasonal = valentines.length > 0;
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  const { customer, restoring } = useAuth();
  const homeOrders = useHomeOrders();
  const hasHomeOrders = !!homeOrders.data?.data.length;
  const ownerKey = customer?.id ? String(customer.id) : null;
  const recentSlugs = usePreferences((state) =>
    ownerKey
      ? (state.recentSlugsByOwner?.[ownerKey] ?? EMPTY_RECENT_SLUGS)
      : EMPTY_RECENT_SLUGS,
  );
  const { width, height, fontScale } = useWindowDimensions();
  const rewardsCompact = useSharedValue(false);
  const pauseUntil = useRef(0);
  const insets = useSafeAreaInsets();
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<FlatList<CarouselItem>>(null);
  const touchingCarousel = useRef(false);
  const scrollEnd = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const screenActive = useScreenActive();
  const tier = useDeviceTier();
  const reduceMotion = useReducedMotion() || tier === "lite";
  const simpleRail = Platform.OS === "android" || reduceMotion;
  const [manual, setManual] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const invitationIndex = valentines.findIndex(
    ({ story }) => !story.occasion || story.placement === "invitation",
  );
  const invitation = useInvitation(
    invitationIndex >= 0 && !restoring,
    screenActive && seasonal,
  );
  const openStory = (id: string) =>
    router.push({ pathname: "/offers/[id]", params: { id } });
  const railOffset = useRef(new Animated.Value(0)).current;
  const availableWidth = Math.max(1, width - insets.left - insets.right);
  const layout = homeLayout(availableWidth, height, fontScale);
  const { contentWidth, heroHeight, collectionCardWidth, productCardWidth } =
    layout;
  // Show saved public photos while refreshing the two independent Home rails.
  // Never put the disk snapshot into the live query cache as a fresh response.
  const preview = useQuery({
    queryKey: ["catalogue", "home", "offline-preview"],
    queryFn: () => cachedLiveCatalogueProducts({ page: 1, perPage: 72 }),
    staleTime: 60_000,
    networkMode: "always",
    retry: false,
  });
  const previewRows = useMemo(() => {
    const category = (id: number) =>
      preview.data
        ?.filter((p) => p.categories.some((c) => c.id === id))
        .slice(0, 6);
    return { deals: category(206), signatures: category(229) };
  }, [preview.data]);
  const catalogue = useQuery({
    queryKey: ["catalogue", "home", "deals-and-steals", 206],
    queryFn: ({ signal }) => shopApi.productsByCategory(206, signal),
    placeholderData: previewRows.deals?.length ? previewRows.deals : undefined,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    // Permit the query function to reach its read-only cached-catalogue
    // fallback when NetInfo has already marked the device offline.
    networkMode: "always",
    refetchOnMount: false,
    refetchOnReconnect: (query) =>
      query.state.status === "error" ? "always" : true,
    refetchOnWindowFocus: (query) =>
      query.state.status === "error" ? "always" : false,
  });
  const signatures = useQuery({
    queryKey: ["catalogue", "home", "category", 229],
    queryFn: ({ signal }) => shopApi.productsByCategory(229, signal),
    placeholderData: previewRows.signatures?.length
      ? previewRows.signatures
      : undefined,
    // This rail owns its small, category-specific live request, so it can
    // begin alongside the carousel without delaying either first paint.
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    networkMode: "always",
    refetchOnMount: false,
    refetchOnReconnect: (query) =>
      query.state.status === "error" ? "always" : true,
    refetchOnWindowFocus: (query) =>
      query.state.status === "error" ? "always" : false,
  });

  const products = useMemo(
    () =>
      (catalogue.data ?? previewRows.deals ?? []).filter(
        (p) => p.images.length > 0,
      ),
    [catalogue.data, previewRows.deals],
  );
  const dealsAndSteals = useMemo(
    () => dealCarouselProducts(products),
    [products],
  );
  const packageLookup = useQuery({
    queryKey: ["catalogue", "pink-simba-package"],
    enabled:
      screenActive &&
      !catalogue.isPending &&
      !products.some(isPinkSimbaPackage),
    queryFn: ({ signal }) =>
      shopApi.browseProducts({ search: "pink simba", perPage: 12 }, signal),
    staleTime: CATALOGUE_STALE_TIME_MS,
    retry: false,
  });
  const simba =
    products.find(isPinkSimbaPackage) ??
    packageLookup.data?.data.find(isPinkSimbaPackage);
  const openSimba = () => {
    if (simba?.is_purchasable && simba.is_in_stock) {
      openProduct(simba);
      return;
    }
    router.push({
      pathname: "/requests",
      params: {
        kind: "support",
        details:
          "I would like to check availability and pricing for the Pink Simba school birthday party package.",
      },
    });
  };
  const [showOccasions, setShowOccasions] = useState(false);
  const occasions = {
    layout,
    openSimba,
    expanded: showOccasions,
    onToggle: () => setShowOccasions((current) => !current),
  };
  const homeContent = useHomeContent();
  // A real catalogue offer can appear on its own. An editor can explicitly hide it.
  const showSimba =
    !homeContent.data?.pink_simba_hidden &&
    ((!homeContent.isError &&
      homeContent.data?.home_carousel.includes("pink-simba")) ||
      (simba?.is_purchasable && simba.is_in_stock));
  const regularItems = useMemo<Exclude<CarouselItem, { kind: "valentine" }>[]>(
    () => [
      ...dealsAndSteals
        .filter(
          (product) =>
            product.images.length > 0 && !isPinkSimbaPackage(product),
        )
        .map((product) => ({
          id: "deal-" + product.id,
          kind: "deal" as const,
          product,
        })),
      ...(showSimba
        ? [{ id: "pink-simba", kind: "simba", product: simba } as const]
        : []),
    ],
    [dealsAndSteals, simba, showSimba],
  );
  const carouselItems = useMemo<CarouselItem[]>(
    () =>
      seasonal
        ? valentines.map((entry) => ({
            id: entry.id,
            kind: "valentine",
            entry,
          }))
        : regularItems,
    [seasonal, valentines, regularItems],
  );
  const pages = useMemo(() => loopPages(carouselItems), [carouselItems]);
  useEffect(() => {
    if (
      !screenActive ||
      reduceMotion ||
      carouselItems.length < 2 ||
      invitation.showing ||
      offscreen ||
      (seasonal && manual)
    )
      return;
    const timer = setInterval(() => {
      if (
        Date.now() < pauseUntil.current ||
        touchingCarousel.current ||
        scrollEnd.current !== undefined
      )
        return;
      const next = activeSlide + 2;
      const offset = next * contentWidth;
      carouselRef.current?.scrollToOffset({ offset, animated: true });
      // Some Android versions omit momentum-end on programmatic paging.
      if (Platform.OS !== "web")
        scrollEnd.current = setTimeout(() => finishSlide(offset), 900);
    }, 6000);
    return () => clearInterval(timer);
  }, [
    screenActive,
    invitation.showing,
    offscreen,
    seasonal,
    manual,
    reduceMotion,
    activeSlide,
    carouselItems.length,
    contentWidth,
  ]);
  // FlatList measures its paging cells once. Re-key it when an orientation,
  // safe-area, or live-deal change alters their width/order, so it cannot hold
  // a partial old page with an incorrect indicator.
  const carouselLayoutKey = `${contentWidth}:${carouselItems
    .map((item) => item.id)
    .join("|")}`;
  const discovery = useQuery({
    queryKey: ["experience", customer?.id],
    queryFn: discoveryHome,
    enabled: !!customer && screenActive && !restoring && !catalogue.isPending,
    staleTime: 60000,
    retry: false,
  });
  const picks = useMemo(() => {
    const home = discovery.data;
    if (
      !home?.preferences.personalised ||
      !(
        home.personal_match ||
        home.preferences.flavours.length ||
        home.preferences.budget_minor
      )
    )
      return [];
    return home.products.flatMap((value) => {
      const result = storeProductSchema.safeParse(value);
      return result.success &&
        result.data.images.length > 0 &&
        result.data.is_in_stock &&
        result.data.is_purchasable &&
        !result.data.payment_test
        ? [result.data]
        : [];
    });
  }, [discovery.data]);
  const planForHome = useCakePlan((s) =>
    s.owner === ownerKey ? s.plan : undefined,
  );
  const signatureProducts = useMemo(
    () =>
      (signatures.data ?? previewRows.signatures ?? [])
        .filter(
          (product) =>
            product.images.length > 0 &&
            product.is_in_stock &&
            product.is_purchasable &&
            productPrice(product) !== null,
        )
        .slice(0, 6),
    [signatures.data, previewRows.signatures],
  );
  const { prices: planPrices } = usePlanPrices(planForHome);
  const plannedPicks = useMemo(
    () =>
      planForHome
        ? rankedMatches(
            [
              ...new Map(
                [...picks, ...(signatures.data ?? [])].map((p) => [p.id, p]),
              ).values(),
            ],
            planForHome,
            Date.now(),
            planPrices,
          ).slice(0, 3)
        : [],
    [picks, signatures.data, planForHome, planPrices],
  );
  const recent = useQuery({
    queryKey: ["recent-cakes", ownerKey, recentSlugs.slice(0, 6)],
    enabled: !!ownerKey && screenActive && recentSlugs.length > 0,
    staleTime: 120_000,
    retry: false,
    queryFn: ({ signal }) =>
      shopApi.productsByIdentifier(recentSlugs.slice(0, 6), signal),
  });
  const recentPreview = useQuery({
    queryKey: ["recent-previews", ownerKey, recentSlugs.slice(0, 6)],
    enabled:
      !!ownerKey && screenActive && recentSlugs.length > 0 && !recent.data,
    networkMode: "always",
    queryFn: () => recentCatalogueProducts(recentSlugs),
    staleTime: 60_000,
  });
  const continueShopping = useMemo(() => {
    const visibleProducts = new Map<string, StoreProduct>(
      [
        ...(recent.data ?? recentPreview.data ?? []),
        ...products,
        ...signatureProducts,
      ].map((product) => [product.slug, product] as const),
    );
    return recentSlugs
      .flatMap((slug) => {
        const product =
          visibleProducts.get(slug) ??
          (recent.data ? undefined : shopApi.cachedProduct(slug));
        const source = products[0] ?? signatureProducts[0];
        if (
          source &&
          source.slug.startsWith("woo-preview-") !==
            slug.startsWith("woo-preview-")
        )
          return [];
        return product &&
          product.images.length > 0 &&
          product.is_in_stock &&
          product.is_purchasable &&
          productPrice(product) !== null
          ? [product]
          : [];
      })
      .slice(0, 6);
  }, [
    products,
    recentSlugs,
    signatureProducts,
    recent.data,
    recentPreview.data,
  ]);

  useEffect(() => {
    if (!screenActive || tier === "lite") return;
    const urls = dealsAndSteals
      .slice(0, 2)
      .map((product) => product.images[0]?.src)
      .filter((url): url is string => Boolean(url));
    if (urls.length)
      void Image.prefetch(urls.map(appMedia), "memory-disk").catch(() => false);
  }, [dealsAndSteals, screenActive, tier]);

  useEffect(() => {
    if (!screenActive || tier === "lite") return;
    const urls = signatureProducts
      .slice(0, 2)
      .map((product) => product.images[0]?.src)
      .filter((url): url is string => Boolean(url));
    if (urls.length)
      void Image.prefetch(urls.map(appMedia), "memory-disk").catch(() => false);
  }, [signatureProducts, screenActive, tier]);

  useEffect(() => {
    setActiveSlide(0);
    setManual(false);
    touchingCarousel.current = false;
    return () => {
      clearTimeout(scrollEnd.current);
      scrollEnd.current = undefined;
    };
  }, [carouselLayoutKey]);

  const openShop = () => router.push("/(tabs)/shop");
  const openProduct = (product: StoreProduct) =>
    router.push({
      pathname: "/product/[id]",
      params: { id: String(product.id), slug: product.slug },
    });
  const finishSlide = (offset: number) => {
    clearTimeout(scrollEnd.current);
    scrollEnd.current = undefined;
    if (touchingCarousel.current) return;
    const { index, reset } = carouselPosition(
      offset,
      contentWidth,
      carouselItems.length,
    );
    setActiveSlide(index);
    const aligned =
      reset ?? (carouselItems.length > 1 ? (index + 1) * contentWidth : 0);
    if (Math.abs(offset - aligned) > 0.5)
      carouselRef.current?.scrollToOffset({ offset: aligned, animated: false });
  };
  const trackPageScroll = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    // Separate thresholds keep small drags and the iOS top bounce from toggling the pill.
    if (y >= 32 && !rewardsCompact.value) rewardsCompact.value = true;
    else if (y <= 6 && rewardsCompact.value) rewardsCompact.value = false;
  });
  const finishPageScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    setOffscreen(y > 190);
  };
  const trackSlide = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Web and short drags without momentum need an explicit settle timer.
    const offset = event.nativeEvent.contentOffset.x;
    clearTimeout(scrollEnd.current);
    scrollEnd.current = setTimeout(() => finishSlide(offset), 160);
  };
  return (
    <View style={{ flex: 1 }}>
      <Screen
        scroll={false}
        header={
          <CommerceBrowseHeader
            right={<HeaderActions />}
            brand={
              <View style={styles.brandBlock}>
                <BrandLogo header />
              </View>
            }
          >
            <HomeSearchBar
              products={signatureProducts.length ? signatureProducts : products}
            />
          </CommerceBrowseHeader>
        }
      >
        <View style={styles.welcome}>
          <HomeWelcome />
          {hasHomeOrders ? (
            <View style={{ marginTop: 8 }}>
              <ActiveOrderCard compact />
            </View>
          ) : null}
        </View>
        <Motion.ScrollView
          style={{ flex: 1 }}
          onScrollBeginDrag={checkScrollPerformance}
          onScroll={trackPageScroll}
          scrollEventThrottle={16}
          onScrollEndDrag={finishPageScroll}
          onMomentumScrollEnd={finishPageScroll}
          onScrollToTop={() => {
            rewardsCompact.value = false;
            setOffscreen(false);
          }}
          directionalLockEnabled
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 112 },
          ]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <SkeletonHandoff
            pending={catalogue.isPending}
            gap={height <= 700 || width < 360 ? 14 : 20}
            placeholder={<HomeSkeleton occasions={occasions} />}
          >
            {catalogue.isError && !products.length && !seasonal ? (
              <>
                <View style={styles.carouselSection}>
                  <EmptyDealSlide
                    height={heroHeight}
                    onPress={openShop}
                    width={contentWidth}
                  />
                </View>
                <OccasionRail {...occasions} />
                <CollectionGrid cardWidth={collectionCardWidth} />
                <SignatureIdeas
                  term=""
                  retry={() => void catalogue.refetch()}
                />
              </>
            ) : (
              <>
                <View style={styles.carouselSection}>
                  {carouselItems.length === 0 ? (
                    <EmptyDealSlide
                      height={heroHeight}
                      onPress={openShop}
                      width={contentWidth}
                    />
                  ) : (
                    <FlatList
                      style={{
                        flexGrow: 0,
                        minHeight: seasonal ? undefined : heroHeight,
                      }}
                      initialNumToRender={tier === "lite" ? 2 : 3}
                      windowSize={tier === "lite" ? 3 : 5}
                      maxToRenderPerBatch={2}
                      initialScrollIndex={carouselItems.length > 1 ? 1 : 0}
                      ref={carouselRef}
                      onTouchStart={() => {
                        clearTimeout(scrollEnd.current);
                        scrollEnd.current = undefined;
                        pauseUntil.current = Date.now() + 10000;
                        touchingCarousel.current = true;
                        if (seasonal) setManual(true);
                      }}
                      onTouchEnd={() => {
                        touchingCarousel.current = false;
                      }}
                      onTouchCancel={() => {
                        touchingCarousel.current = false;
                      }}
                      key={carouselLayoutKey}
                      data={pages}
                      decelerationRate="fast"
                      disableIntervalMomentum
                      getItemLayout={(_, index) => ({
                        index,
                        length: contentWidth,
                        offset: contentWidth * index,
                      })}
                      horizontal
                      keyExtractor={(item, index) => item.id + "-" + index}
                      onScroll={Platform.OS === "web" ? trackSlide : undefined}
                      scrollEventThrottle={64}
                      onMomentumScrollBegin={() => {
                        if (Date.now() < pauseUntil.current) {
                          clearTimeout(scrollEnd.current);
                          scrollEnd.current = undefined;
                        }
                      }}
                      onScrollEndDrag={(event) => {
                        touchingCarousel.current = false;
                        trackSlide(event);
                      }}
                      onMomentumScrollEnd={(event) =>
                        finishSlide(event.nativeEvent.contentOffset.x)
                      }
                      pagingEnabled
                      renderItem={({ item, index }) => (
                        <View
                          style={{ width: contentWidth }}
                          aria-hidden={
                            carouselItems.length > 1 &&
                            (index === 0 || index === pages.length - 1)
                          }
                        >
                          {item.kind === "valentine" ? (
                            <ValentineSlide
                              entry={item.entry}
                              photo={mediaSource(item.entry.story.image_url)}
                              onOpen={() => openStory(item.id)}
                            />
                          ) : item.kind === "deal" ? (
                            <DealSlide
                              height={heroHeight}
                              onPress={() => openProduct(item.product)}
                              product={item.product}
                            />
                          ) : (
                            <SimbaSlide
                              height={heroHeight}
                              available={
                                !!(
                                  item.product?.is_in_stock &&
                                  item.product.is_purchasable
                                )
                              }
                              onPress={openSimba}
                            />
                          )}
                        </View>
                      )}
                      showsHorizontalScrollIndicator={false}
                      snapToInterval={contentWidth}
                    />
                  )}
                  {seasonal && carouselItems.length > 1 ? (
                    <RecipientTabs
                      entries={valentines}
                      index={activeSlide}
                      onSelect={(index) => {
                        setManual(true);
                        setActiveSlide(index);
                        carouselRef.current?.scrollToOffset({
                          offset: (index + 1) * contentWidth,
                          animated: !reduceMotion,
                        });
                      }}
                    />
                  ) : carouselItems.length > 1 ? (
                    <View
                      accessible
                      accessibilityLabel={`Offer ${activeSlide + 1} of ${carouselItems.length}`}
                      style={styles.carouselDots}
                    >
                      {carouselItems.length > 10 ? (
                        <Text
                          style={{
                            color: colors.muted,
                            fontSize: 12,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {activeSlide + 1} / {carouselItems.length}
                        </Text>
                      ) : (
                        carouselItems.map((item, index) => (
                          <View
                            key={item.id}
                            style={[
                              styles.carouselDot,
                              index === activeSlide && styles.carouselDotActive,
                            ]}
                          />
                        ))
                      )}
                    </View>
                  ) : null}
                </View>

                <OccasionRail {...occasions} />
                {seasonal && regularItems.length ? (
                  <View style={{ gap: 9 }}>
                    <HomeSectionTitle title="Deals & steals" />
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 10 }}
                    >
                      {regularItems.map((item) => (
                        <Pressable
                          key={item.id}
                          accessibilityRole="button"
                          onPress={() =>
                            item.kind === "simba"
                              ? openSimba()
                              : openProduct(item.product)
                          }
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            width: 196,
                            borderRadius: 16,
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            borderWidth: 1,
                            overflow: "hidden",
                          }}
                        >
                          <Image
                            accessible={false}
                            source={
                              item.kind === "simba"
                                ? schoolPartyPhoto
                                : item.product.images[0]?.src
                                  ? {
                                      uri: appMedia(item.product.images[0].src),
                                    }
                                  : require("../../../assets/cake-city-symbol.png")
                            }
                            style={{ width: 68, height: 68 }}
                            contentFit="cover"
                          />
                          <View style={{ flex: 1, gap: 4, paddingRight: 8 }}>
                            <Text
                              numberOfLines={2}
                              style={{
                                color: colors.ink,
                                fontSize: 13,
                                fontWeight: "700",
                              }}
                            >
                              {item.kind === "simba"
                                ? "Pink Simba"
                                : carouselProductTitle(item.product)}
                            </Text>
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: "600",
                                color: colors.brandStrong,
                              }}
                            >
                              View offer →
                            </Text>
                          </View>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
                {seasonal && catalogue.isError && !products.length ? (
                  <Feedback
                    error={catalogue.error}
                    onRetry={() => void catalogue.refetch()}
                  />
                ) : null}
                <CollectionGrid cardWidth={collectionCardWidth} />
                <CampaignStories />

                {continueShopping.length ? (
                  <View style={styles.continueShopping}>
                    <View style={styles.sectionPadding}>
                      <HomeSectionTitle title="Recently viewed" />
                    </View>
                    <RecentlyViewedCakes
                      previewOnly={!recent.data && !!recentPreview.data?.length}
                      contentContainerStyle={styles.productRail}
                      products={continueShopping}
                      width={productCardWidth}
                    />
                  </View>
                ) : null}

                <View style={styles.featured}>
                  <View style={styles.sectionPadding}>
                    <HomeSectionTitle
                      onPress={() =>
                        plannedPicks.length
                          ? router.push("/(tabs)/shop")
                          : picks.length
                            ? router.push("/for-you")
                            : router.push({
                                pathname: "/(tabs)/shop",
                                params: {
                                  categoryName: "signature cakes",
                                  department: "Signature Cakes",
                                },
                              })
                      }
                      title={
                        plannedPicks.length
                          ? "For your celebration"
                          : picks.length
                            ? discovery.data?.reason ===
                              "For your upcoming celebration"
                              ? "For your celebration"
                              : "Picked for you"
                            : "Signature Cakes"
                      }
                    />
                  </View>
                  <SkeletonHandoff
                    pending={signatures.isPending && !picks.length}
                    placeholder={
                      <View style={styles.signatureLoading}>
                        <Skeleton
                          height={205}
                          radius={22}
                          width={productCardWidth}
                        />
                        <Skeleton
                          height={205}
                          radius={22}
                          width={productCardWidth}
                        />
                      </View>
                    }
                  >
                    {picks.length || signatureProducts.length ? (
                      <Animated.FlatList
                        directionalLockEnabled
                        decelerationRate="fast"
                        snapToInterval={productCardWidth + 13}
                        scrollEventThrottle={16}
                        onScroll={
                          simpleRail
                            ? undefined
                            : Animated.event(
                                [
                                  {
                                    nativeEvent: {
                                      contentOffset: { x: railOffset },
                                    },
                                  },
                                ],
                                { useNativeDriver: Platform.OS !== "web" },
                              )
                        }
                        contentContainerStyle={styles.productRail}
                        data={
                          plannedPicks.length
                            ? plannedPicks
                            : picks.length
                              ? picks
                              : signatureProducts
                        }
                        horizontal
                        initialNumToRender={3}
                        keyExtractor={(product) => String(product.id)}
                        maxToRenderPerBatch={3}
                        renderItem={({ item, index }) => (
                          <Animated.View
                            style={{
                              transform: simpleRail
                                ? []
                                : [
                                    {
                                      scale: railOffset.interpolate({
                                        inputRange: [
                                          index - 2,
                                          index - 1,
                                          index,
                                          index + 1,
                                        ].map(
                                          (i) => i * (productCardWidth + 13),
                                        ),
                                        outputRange: [0.974, 1, 1, 0.974],
                                        extrapolate: "clamp",
                                      }),
                                    },
                                  ],
                            }}
                          >
                            <ProductTile
                              compact
                              product={item}
                              width={productCardWidth}
                            />
                          </Animated.View>
                        )}
                        showsHorizontalScrollIndicator={false}
                        windowSize={3}
                      />
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        onPress={openShop}
                        style={styles.featuredEmpty}
                      >
                        <Text style={styles.featuredEmptyText}>
                          Explore Signature Cakes
                        </Text>
                        <Ionicons
                          color={colors.brandStrong}
                          name="arrow-forward"
                          size={17}
                        />
                      </Pressable>
                    )}
                  </SkeletonHandoff>
                </View>
              </>
            )}
          </SkeletonHandoff>
        </Motion.ScrollView>
        <PromotionsShelf floating collapsed={rewardsCompact} />
      </Screen>
      {invitation.showing ? (
        <Invitation
          entries={valentines}
          initial={Math.max(0, invitationIndex)}
          onClose={invitation.close}
          onOpen={openStory}
        />
      ) : null}
    </View>
  );
}

function DealSlide({
  height,
  onPress,
  product,
}: {
  height: number;
  onPress: () => void;
  product: StoreProduct;
}) {
  // The photo and its scrim are the same in both themes. Keep their
  // foreground colours paired with the actual background of each badge.
  const styles = baseStyles;
  const deal = isDealsAndSteals(product);
  const badgeInk = deal ? "#FFFFFF" : "#80104A";
  const price = productPrice(product);
  const image = product.images[0]?.src;
  return (
    <Pressable
      accessibilityHint="Opens this cake and its available options"
      accessibilityLabel={`${plainText(product.name)}. ${
        price !== null ? money(price) : "View offer"
      }`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.dealHero,
        { minHeight: height },
        pressed && styles.pressed,
      ]}
    >
      {image ? (
        <LoadingImage
          cachePolicy="memory-disk"
          contentFit="cover"
          source={{ uri: image }}
          style={styles.heroImage}
          transition={120}
        />
      ) : null}
      <LinearGradient
        colors={[
          "rgba(39,18,30,0)",
          "rgba(35,12,24,0.12)",
          "rgba(27,9,20,0.90)",
        ]}
        locations={[0, 0.4, 1]}
        end={{ x: 0.5, y: 1 }}
        start={{ x: 0.5, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.dealPill,
          { backgroundColor: deal ? "#B80068" : "#FFF2F8" },
        ]}
      >
        <Ionicons
          color={badgeInk}
          name={deal ? "pricetag" : "ribbon"}
          size={12}
        />
        <Text style={[styles.dealPillText, { color: badgeInk }]}>
          {deal ? "Deals & Steals" : "Signature Cakes"}
        </Text>
      </View>
      <View style={styles.dealFooter}>
        <View style={styles.dealCopy}>
          <Text numberOfLines={2} style={styles.dealTitle}>
            {carouselProductTitle(product)}
          </Text>
          <Text style={styles.dealPrice}>
            {product.type === "variable" && price !== null ? "From " : ""}
            {price !== null ? money(price) : "View offer"}
          </Text>
          {!product.is_in_stock || !product.is_purchasable ? (
            <Text style={styles.dealLabel}>Ordering currently unavailable</Text>
          ) : null}
        </View>
        <View style={styles.dealArrow}>
          <Ionicons color="#321827" name="arrow-forward" size={18} />
        </View>
      </View>
    </Pressable>
  );
}

function EmptyDealSlide({
  height,
  onPress,
  width,
}: {
  height: number;
  onPress: () => void;
  width: number;
}) {
  const styles = useThemedStyles(baseStyles);
  return (
    <Pressable
      accessibilityLabel="Browse the Cake City collection"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.emptyHero,
        { width, minHeight: height },
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={["#5A223E", tokens.color.brandStrong, tokens.color.brand]}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <Ionicons name="sparkles" color="rgba(255,255,255,0.96)" size={44} />
      <Text style={styles.emptyTitle}>Explore our cakes</Text>
      <Text style={styles.emptyCopy}>Browse by flavour, size or occasion.</Text>
    </Pressable>
  );
}

function HomeSectionTitle({
  title,
  onPress,
  accessibilityLabel,
  expanded,
}: {
  title: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  expanded?: boolean;
}) {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.headingRow}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ?? "See all " + title.toLowerCase()
          }
          accessibilityState={expanded === undefined ? undefined : { expanded }}
          onPress={onPress}
          hitSlop={10}
          style={({ pressed }) => [styles.allAction, pressed && styles.pressed]}
        >
          <Text style={styles.allLabel}>
            {expanded ? "Show less" : "See all"}
          </Text>
          <Ionicons
            name={
              expanded === undefined
                ? "chevron-forward"
                : expanded
                  ? "chevron-up"
                  : "chevron-down"
            }
            color={colors.brandStrong}
            size={13}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

function OccasionRail({
  openSimba,
  layout,
  expanded,
  onToggle,
}: OccasionProps) {
  const { occasionWidth, occasionSize, occasionColumns, gridWidth } = layout;
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark } = useTheme();
  const canExpand = occasionColumns < occasionIdeas.length;
  const showGrid = expanded && canExpand;
  const tiles = occasionIdeas.map((occasion) => (
    <Pressable
      key={occasion.id}
      accessibilityHint={
        occasion.id === "pink-simba"
          ? "View or ask about the Pink Simba package"
          : "Opens Cake City cakes for this occasion"
      }
      accessibilityLabel={`Browse ${occasion.title} cakes`}
      accessibilityRole="button"
      onPress={() =>
        occasion.id === "pink-simba"
          ? openSimba()
          : router.push({
              pathname: "/(tabs)/shop",
              params: {
                search: occasion.query,
                department: occasion.department ?? occasion.title,
              },
            })
      }
      style={({ pressed }) => [
        styles.occasionChip,
        { width: showGrid ? gridWidth : occasionWidth },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.occasionArtwork,
          {
            width: occasionSize,
            height: occasionSize,
            borderRadius: occasionSize / 2,
          },
          {
            backgroundColor: isDark ? colors.surfaceTint : occasion.tint,
          },
        ]}
      >
        <LoadingImage
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition={occasion.id === "pink-simba" ? "top" : "center"}
          recyclingKey={`occasion-${occasion.id}`}
          source={
            typeof occasion.image === "string"
              ? { uri: occasion.image }
              : occasion.image
          }
          style={styles.occasionImage}
          transition={120}
        />
      </View>
      <Text
        style={[
          styles.occasionLabelText,
          layout.compactLabels && { fontSize: 12, lineHeight: 16 },
        ]}
      >
        {occasion.title}
      </Text>
    </Pressable>
  ));
  return (
    <View style={styles.browseSection}>
      <HomeSectionTitle
        title="Shop by occasion"
        onPress={canExpand ? onToggle : undefined}
        expanded={showGrid}
        accessibilityLabel={
          showGrid ? "Show fewer occasions" : "See all occasions"
        }
      />
      {showGrid ? (
        <View
          style={[
            styles.occasionGrid,
            { width: layout.gridSpan, alignSelf: "center" },
          ]}
        >
          {tiles}
        </View>
      ) : (
        <ScrollView
          key={occasionWidth}
          horizontal
          directionalLockEnabled
          scrollEnabled={canExpand}
          snapToInterval={occasionWidth + occasionGap}
          decelerationRate="fast"
          contentContainerStyle={[
            styles.occasionRail,
            !canExpand && { flexGrow: 1, justifyContent: "center" },
          ]}
          showsHorizontalScrollIndicator={false}
        >
          {tiles}
        </ScrollView>
      )}
    </View>
  );
}

function CollectionGrid({ cardWidth }: { cardWidth: number }) {
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark } = useTheme();
  return (
    <View style={styles.collectionSection}>
      <HomeSectionTitle
        title="Find your flavour"
        accessibilityLabel="See all cakes"
        onPress={() => router.push("/(tabs)/shop")}
      />
      <ScrollView
        horizontal
        snapToInterval={cardWidth + collectionGap}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.collectionGrid}
      >
        {homeCollections.map((collection) => (
          <Pressable
            key={collection.id}
            accessibilityHint="Opens this category in Shop"
            accessibilityLabel={`Browse ${collection.name}`}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/(tabs)/shop",
                params: {
                  categoryName: collection.lookup[0],
                  department: collection.name,
                },
              })
            }
            style={({ pressed }) => [
              styles.collectionCard,
              {
                width: cardWidth,
                backgroundColor: isDark ? colors.surfaceTint : collection.tint,
              },
              pressed && styles.pressed,
            ]}
          >
            <LoadingImage
              cachePolicy="memory-disk"
              contentFit="cover"
              source={{ uri: collection.image }}
              style={[
                styles.collectionImage,
                {
                  height: Math.round(
                    Math.max(96, Math.min(116, cardWidth * 0.72)),
                  ),
                },
              ]}
              transition={140}
            />
            <View
              style={[
                styles.collectionLabelBand,
                { backgroundColor: colors.surfaceRaised },
              ]}
            >
              <Text numberOfLines={2} style={styles.collectionLabel}>
                {collection.name}
              </Text>
              <View style={styles.collectionArrow}>
                <Ionicons
                  color={colors.brandStrong}
                  name="arrow-forward"
                  size={13}
                />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  heroImage: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  welcome: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 5,
  },
  content: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 128,
    gap: 14,
    overflow: "hidden",
  },
  brandBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  carouselSection: { gap: 4, overflow: "hidden" },
  dealHero: {
    justifyContent: "space-between",
    gap: 26,
    padding: 14,
    overflow: "hidden",
    borderRadius: 20,
    backgroundColor: "#402034",
  },
  dealCopy: { flex: 1, minWidth: 0, gap: 3 },
  dealPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.76)",
  },
  dealPillText: { fontSize: 11, fontWeight: "700", flexShrink: 1 },
  dealTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
    letterSpacing: -0.7,
  },
  dealFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  dealLabel: { color: "#FFFFFF", fontSize: 12, fontWeight: "500" },
  dealPrice: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  dealArrow: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.96)",
  },
  emptyHero: {
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 7,
    overflow: "hidden",
    padding: 18,
    borderRadius: 20,
    ...tokens.shadow.floating,
  },
  emptyTitle: {
    maxWidth: "82%",
    color: "#FFFFFF",
    fontSize: 19,
    lineHeight: 27,
    fontWeight: "900",
  },
  emptyCopy: {
    maxWidth: "88%",
    color: "rgba(255,255,255,0.86)",
    fontSize: 12,
    lineHeight: 17,
  },
  carouselDots: {
    minHeight: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  carouselDot: {
    width: 5,
    height: 5,
    flexShrink: 1,
    borderRadius: 3,
    backgroundColor: tokens.color.mutedSoft,
  },
  carouselDotActive: { width: 16, backgroundColor: tokens.color.brandStrong },
  browseSection: { gap: 12 },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heading: {
    flex: 1,
    color: tokens.color.ink,
    fontFamily: Platform.OS === "ios" ? "System" : undefined,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "600",
  },
  allAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minHeight: 24,
    minWidth: 44,
  },
  allLabel: {
    color: tokens.color.brandStrong,
    fontSize: 13,
    fontWeight: "600",
  },
  occasionRail: { gap: occasionGap },
  occasionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: occasionGap,
    rowGap: 12,
  },
  occasionChip: { alignItems: "center", gap: 5 },
  occasionArtwork: {
    borderRadius: 32,
    overflow: "hidden",
  },
  occasionImage: { width: "100%", height: "100%" },
  occasionLabelText: {
    color: tokens.color.ink,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    textAlign: "center",
  },
  collectionSection: { gap: 9 },
  collectionGrid: { flexDirection: "row", gap: collectionGap },
  collectionCard: {
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.color.border,
  },
  collectionImage: { width: "100%" },
  collectionArrow: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.color.brandLight,
  },
  collectionLabelBand: {
    minHeight: 40,
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  collectionLabel: {
    flex: 1,
    color: tokens.color.ink,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  featured: { gap: 12, marginHorizontal: -16 },
  continueShopping: { gap: 12, marginHorizontal: -16 },
  sectionPadding: { paddingHorizontal: 16 },
  productRail: { gap: 13, paddingHorizontal: 16, paddingBottom: 4 },
  featuredEmpty: {
    minHeight: 76,
    marginHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: tokens.color.brandLight,
  },
  featuredEmptyText: {
    color: tokens.color.cocoa,
    fontSize: 13,
    fontWeight: "800",
  },
  signatureLoading: {
    flexDirection: "row",
    gap: 13,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  loading: { gap: 20 },
  skeletonRail: { flexDirection: "row", gap: 13 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
});
