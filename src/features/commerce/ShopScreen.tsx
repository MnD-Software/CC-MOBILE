import { checkScrollPerformance, useDeviceTier } from "@/design/device-tier";
import { usePlanPrices } from "./usePlanPrices";
import { usePreviewSearch } from "../experience/ReviewFeatures";
import { rankedMatches, planPrice } from "./plan-match";
import { catalogueKind } from "./catalogue-kind";
import type { Slot } from "../experience/FulfilmentSlots";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useCakePlan } from "./cake-plan";
import { cakeSizes, confirmedServings } from "../celebrations/planning";
import { browseSnapshot, fitsPlan } from "./shopping-tools";
import { SignatureIdeas, useCakeIdeas } from "./CakeIdeas";
import { closestCakes, matchesSearchIntent } from "./cake-suggestions";
import { validRequestTime } from "./preparation";
import { PlanSheet, CompareSheet, ShopTools } from "./ShopTools";
import { performHaptic } from "@/design/haptics";
import { BakeryArt } from "@/components/ui/BakeryArt";
import { useScreenActive } from "@/design/useScreenActive";
import {
  ValentineSeason,
  useValentines,
} from "@/features/editorial/ValentineSeason";
import {
  Invitation,
  InvitationLink,
  useInvitation,
} from "@/features/editorial/ValentineEdit";
import { SearchIcon } from "@/components/ui/SearchIcon";
import { SearchSurface } from "@/components/ui/InteractionMotion";
import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { LoadingImage as Image } from "@/components/ui/LoadingImage";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { searchHeight, searchStyles } from "@/components/ui/search-styles";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Chip,
  CommerceBrowseHeader,
  Feedback,
  IconButton,
  ProductTile,
  Screen,
} from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { SearchLoading } from "./SearchLoading";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { plainText, type StoreProduct } from "./contracts";
import { CATALOGUE_GC_TIME_MS, CATALOGUE_STALE_TIME_MS, shopApi } from "./api";
import { suggestedSearchTerm, browseSearchIdeas } from "./search-intelligence";
import { productGrid } from "./product-grid";
import { selectRecentSearches, usePreferences } from "./store";
import { shopSorts, type ShopSort, parseBudget } from "./shop-browse";
import { ShopOptionsSheet, type ShopSheetMode } from "./ShopOptionsSheet";

import { HeaderActions } from "@/components/storefront/HeaderActions";
import { SearchPredictions } from "./SearchPredictions";
import { CakeSearchHint } from "./CakeSearchHint";
import { BrandLogo } from "@/components/BrandLogo";
import {
  departmentPhoto,
  hasPhotoDepartment,
  shopDepartments,
  departmentForCategory,
  matchesShopSelection,
  type ShopDepartmentId,
} from "./shop-departments";
const knownIds: Record<string, number> = {
  "signature cakes": 229,
  "vanilla base sponge": 169,
  "chocolate base sponge": 168,
  "pound cakes": 170,
  "cheese cakes": 171,
  "deals and steals": 206,
  "custom cakes": 123,
  cupcakes: 110,
  "tea cakes": 112,
  "party accessories": 109,
  cookies: 111,
};

export function ShopScreen({ searchOnly = false }: { searchOnly?: boolean }) {
  return searchOnly ? (
    <ShopContent searchOnly />
  ) : (
    <ValentineSeason>
      <ShopContent searchOnly={false} />
    </ValentineSeason>
  );
}
function ShopContent({ searchOnly }: { searchOnly: boolean }) {
  const entries = useValentines();
  const active = useScreenActive();
  const invite = useInvitation(false, active && entries.length > 0);
  const styles = useThemedStyles(baseStyles);
  const {
    width: screenWidth,
    height: screenHeight,
    fontScale,
  } = useWindowDimensions();
  const lite = useDeviceTier() === "lite";
  const compact = screenWidth < 360 || screenHeight <= 700;
  const paneGutter = screenWidth < 360 ? 6 : 10;
  const compactHeader = screenWidth < 400 || fontScale > 1.2;
  const { customer } = useAuth();
  const plan = useCakePlan((s) =>
    s.owner === customer?.id ? s.plan : undefined,
  );
  const capacity = useQuery({
    queryKey: ["fulfilment-slots", customer?.id, plan?.mode],
    queryFn: ({ signal }) =>
      api.get<Slot[]>("/v1/experience/slots?fulfilment=" + plan?.mode, {
        auth: true,
        signal,
      }),
    enabled: !!customer && !!plan && active,
    staleTime: 15000,
    refetchInterval: active && plan ? 30000 : false,
    retry: false,
  });
  const [planning, setPlanning] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [pair, setPair] = useState<StoreProduct[]>([]);
  const [showPair, setShowPair] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!plan || !active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [plan, active]);
  const choosePair = useCallback(
    (p: StoreProduct) => {
      const next = pair.some((x) => x.id === p.id)
        ? pair.filter((x) => x.id !== p.id)
        : [...pair.slice(-1), p];
      setPair(next);
      void performHaptic("selection");
      if (next.length === 2) setShowPair(true);
    },
    [pair],
  );
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{
    category?: string;
    categoryName?: string;
    search?: string;
    searchRequest?: string;
    quick?: string;
    department?: string;
    focus?: string;
  }>();
  const insets = useSafeAreaInsets();
  const searchInputRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<StoreProduct>>(null);
  const [predicting, setPredicting] = useState(false);
  const [search, setSearch] = useState(params.search ?? "");
  useFocusEffect(
    useCallback(() => {
      if (!searchOnly && params.focus !== "1") return;
      const frame = requestAnimationFrame(() =>
        searchInputRef.current?.focus(),
      );
      return () => cancelAnimationFrame(frame);
    }, [searchOnly, params.focus]),
  );
  const [debounced, setDebounced] = useState(search);
  const [department, setDepartment] = useState<ShopDepartmentId>("all");
  const [subfilter, setSubfilter] = useState("all");
  const [pulling, setPulling] = useState(false);
  const [paneWidth, setPaneWidth] = useState(0);
  const [category, setCategory] = useState<number | undefined>();
  const [sort, setSort] = useState<ShopSort>("price-asc");
  const [sheet, setSheet] = useState<ShopSheetMode | null>(null);
  const [budget, setBudget] = useState<Partial<ReturnType<typeof parseBudget>>>(
    {},
  );
  const [planningShortcut, setPlanningShortcut] = useState<
    "today" | "guests"
  >();
  const lastShortcut = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      searchOnly ||
      !active ||
      !params.searchRequest ||
      lastShortcut.current === params.searchRequest
    )
      return;
    lastShortcut.current = params.searchRequest;
    if (params.quick === "budget") setSheet("filters");
    if (params.quick === "guests" || params.quick === "today") {
      setPlanningShortcut(params.quick);
      setPlanning(true);
    }
  }, [searchOnly, active, params.quick, params.searchRequest]);
  const rememberSearch = usePreferences((s) => s.search);
  const recentSearches = usePreferences(selectRecentSearches);
  const categoryList = useQuery({
    queryKey: ["catalogue", "categories"],
    queryFn: ({ signal }) => shopApi.categories(signal),
    retry: false,
    refetchOnMount: false,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
  });
  const categoryName = plainText(params.categoryName ?? "").toLowerCase();
  const matchedCategory = categoryList.data?.find(
    (item) =>
      plainText(item.name).toLowerCase() === categoryName ||
      item.slug === categoryName.replace(/\s+/g, "-"),
  );
  const routeCategory = params.category
    ? Number(params.category)
    : (matchedCategory?.id ?? knownIds[categoryName]);
  useEffect(() => {
    const selected = routeCategory;
    setCategory(
      Number.isSafeInteger(selected) &&
        selected > 0 &&
        !hasPhotoDepartment(selected)
        ? selected
        : undefined,
    );
    const next = departmentForCategory(selected);
    setDepartment(next);
    setSubfilter(shopDepartments.find((d) => d.id === next)!.filters[0].id);
    setSearch(params.search ?? "");
  }, [routeCategory, params.categoryName, params.search, params.searchRequest]);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const selection = shopDepartments.find((item) => item.id === department)!;
  const selectedCategories =
    debounced || department === "accessories" || department === "cookies"
      ? undefined
      : category
        ? [category]
        : selection.categories;
  const products = useInfiniteQuery({
    networkMode: "always",
    refetchOnReconnect: "always",
    queryKey: [
      "catalogue",
      "shop-browse",
      {
        search: debounced,
        categories: selectedCategories,
        sort,
        excludeAccessories: department === "all" && !debounced,
        accessoriesOnly: department === "accessories",
        excludeCookies: department === "all" && !debounced,
        excludeCupcakes: department === "all" && !debounced,
        cookiesOnly: department === "cookies",
        ...budget,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      shopApi.browseProducts(
        {
          page: pageParam,
          includeUnpictured: !!debounced,
          perPage: 24,
          search: suggestedSearchTerm(debounced) ?? debounced,
          categories: selectedCategories,
          sort,
          excludeAccessories: department === "all" && !debounced,
          accessoriesOnly: department === "accessories",
          excludeCookies: department === "all" && !debounced,
          excludeCupcakes: department === "all" && !debounced,
          cookiesOnly: department === "cookies",
          ...budget,
        },
        signal,
      ),
    getNextPageParam: (last) => last.nextPage,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    retry: false,
    refetchOnMount: (q) => {
      const first = q.state.data?.pages[0];
      if (first?.offline) return "always";
      if (department === "accessories") return true;
      return (department === "cupcakes" || department === "cookies") &&
        first?.data.length === 0
        ? "always"
        : false;
    },
    refetchOnWindowFocus: false,
  });
  const catalogue = useMemo(() => {
    const unique = new Map<number, StoreProduct>();
    for (const page of products.data?.pages ?? []) {
      for (const product of page.data) unique.set(product.id, product);
    }
    return Array.from(unique.values());
  }, [products.data]);
  const collectionRows = useMemo(
    () =>
      debounced
        ? catalogue.filter((p) => matchesSearchIntent(p, debounced))
        : catalogue.filter((product) =>
            matchesShopSelection(product, department, subfilter),
          ),
    [catalogue, department, subfilter, debounced],
  );
  const [matchTarget, setMatchTarget] = useState(12);
  useEffect(
    () => setMatchTarget(12),
    [department, category, subfilter, debounced, budget, sort, plan],
  );
  const expired = !!plan && !validRequestTime(plan.time, false, now);
  const closed =
    expired ||
    (!!plan &&
      !!capacity.data &&
      (plan.slot
        ? !capacity.data.some(
            (s) =>
              s.id === plan.slot &&
              s.enabled &&
              !s.full &&
              !s.booking_closed &&
              Date.parse(s.cutoff_at) > now &&
              Date.parse(s.starts_at) === Date.parse(plan.time),
          )
        : !!capacity.data.length));
  const {
    prices: planPrices,
    pending: pricingPlan,
    error: pricingUnavailable,
  } = usePlanPrices(plan);
  const exactRows = useMemo(
    () =>
      closed
        ? []
        : plan
          ? [
              ...rankedMatches(collectionRows, plan, now, planPrices),
              ...collectionRows.filter(
                (p) =>
                  catalogueKind(p) !== "cake" &&
                  p.is_in_stock &&
                  p.is_purchasable &&
                  !p.payment_test,
              ),
            ]
          : collectionRows,
    [closed, plan, collectionRows, now, planPrices],
  );
  usePreviewSearch(
    debounced,
    active &&
      products.isSuccess &&
      !products.isFetching &&
      (!products.hasNextPage || exactRows.length > 0) &&
      !closed,
    exactRows.length === 0,
  );
  const needIdeas =
    !!debounced &&
    !closed &&
    !exactRows.length &&
    !products.isPending &&
    !products.hasNextPage;
  const ideas = useCakeIdeas(active && needIdeas, debounced);
  const alternatives = useMemo(() => {
    if (!needIdeas) return null;
    const eligible = browseSnapshot(ideas.data?.data ?? [], budget).filter(
      (p) =>
        !plan ||
        (fitsPlan(p, plan, now) && planPrice(p, plan, planPrices) != null),
    );
    return closestCakes(eligible, debounced);
  }, [needIdeas, ideas.data, budget, plan, now, debounced, planPrices]);
  const rows = alternatives ? alternatives.items.slice(0, 8) : exactRows;
  useEffect(() => {
    if (
      active &&
      (plan || !rows.length) &&
      !closed &&
      rows.length < matchTarget &&
      products.hasNextPage &&
      !products.isFetching &&
      !products.isError
    )
      void products.fetchNextPage();
  }, [
    active,
    plan,
    debounced,
    rows.length,
    matchTarget,
    closed,
    products.hasNextPage,
    products.isFetching,
    products.isError,
    products.fetchNextPage,
  ]);
  const collection = debounced
    ? "Search results"
    : (categoryList.data?.find((item) => item.id === category)?.name ??
      selection.name);
  const {
    columns,
    tileWidth,
    gap: productGap,
    inset,
  } = productGrid(
    paneWidth - 2 * paneGutter,
    fontScale,
    searchOnly || !!debounced,
  );
  const renderProduct = useCallback(
    ({ item }: { item: StoreProduct }) => (
      <View style={{ width: tileWidth }}>
        <ProductTile
          product={item}
          searchResult={!!debounced}
          compact
          layout="shop"
          width={tileWidth}
        />
        {plan && catalogueKind(item) === "cake" && (
          <Text
            style={{
              fontSize: 11,
              fontWeight: "600",
              color: colors.brandStrong,
              textAlign: "center",
              paddingVertical: 4,
            }}
          >
            {plan.guests ? suggestedSize(item, plan.guests) : "Fits your date"}
          </Text>
        )}
        {comparing ? (
          <Button
            size="sm"
            variant={pair.some((p) => p.id === item.id) ? "primary" : "outline"}
            label={pair.some((p) => p.id === item.id) ? "Remove" : "Compare"}
            onPress={() => choosePair(item)}
          />
        ) : null}
      </View>
    ),
    [
      tileWidth,
      comparing,
      pair,
      choosePair,
      plan,
      colors.brandStrong,
      debounced,
    ],
  );
  const hasBudget =
    budget.minimumKes !== undefined || budget.maximumKes !== undefined;
  const budgetLabel = hasBudget
    ? `${budget.minimumKes ?? 0}${budget.maximumKes === undefined ? "+" : `–${budget.maximumKes}`} KSh`
    : "Your budget";
  const suggestion = suggestedSearchTerm(debounced);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [department, category, subfilter, debounced, budget, sort, plan]);

  const selectDepartment = (id: ShopDepartmentId) => {
    setDepartment(id);
    setSubfilter(shopDepartments.find((d) => d.id === id)!.filters[0].id);
    setCategory(undefined);
    setSearch("");
  };
  const changeSearch = (value: string) => {
    setSearch(value);
    setCategory(undefined);
    setDepartment("all");
    setSubfilter("all");
  };
  const submitSearch = () => {
    setPredicting(false);
    if (search.trim()) rememberSearch(search.trim());
    setDebounced(search.trim());
    if (search.trim() === debounced) void products.refetch();
  };
  return (
    <Screen
      scroll={false}
      header={
        <CommerceBrowseHeader
          suggestions={
            <SearchPredictions
              query={search}
              active={predicting}
              products={debounced ? rows : catalogue}
              resultTerm={debounced}
              finding={products.isPending || (needIdeas && ideas.isPending)}
              alternatives={
                alternatives
                  ? alternatives.related
                    ? "Closest matches"
                    : "Other cakes to explore"
                  : undefined
              }
              onSelect={() => {
                setPredicting(false);
                searchInputRef.current?.blur();
              }}
              onSearch={(value) => {
                changeSearch(value);
                setDebounced(value);
                rememberSearch(value);
                setPredicting(false);
              }}
            />
          }
          right={<HeaderActions />}
          brand={
            <View style={styles.titleRow}>
              {searchOnly ? (
                <IconButton
                  name="arrow-back"
                  label="Go back"
                  plain
                  onPress={() =>
                    router.canGoBack()
                      ? router.back()
                      : router.navigate("/(tabs)/shop")
                  }
                />
              ) : null}
              {searchOnly && compactHeader ? null : (
                <BrandLogo header width={searchOnly ? 60 : 76} />
              )}
            </View>
          }
        >
          <SearchSurface
            expanded={predicting}
            style={[
              styles.searchGlass,
              {
                backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
                borderColor: predicting ? colors.brandStrong : colors.border,
              },
            ]}
          >
            <View style={styles.search}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search products"
                onPress={submitSearch}
                style={{
                  minWidth: searchHeight,
                  minHeight: searchHeight,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SearchIcon size={28} />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <TextInput
                  ref={searchInputRef}
                  value={search}
                  onChangeText={(value) => {
                    changeSearch(value);
                    setPredicting(true);
                  }}
                  onFocus={() => setPredicting(true)}
                  onBlur={() => {
                    if (!search && Platform.OS !== "web") setPredicting(false);
                  }}
                  placeholder={predicting ? "Search cakes" : ""}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="Search Cake City"
                  autoFocus={searchOnly || params.focus === "1"}
                  maxLength={120}
                  returnKeyType="search"
                  autoCorrect={false}
                  onSubmitEditing={submitSearch}
                  style={styles.searchInput}
                />
                {!predicting && !search ? (
                  <CakeSearchHint products={catalogue} intervalMs={3500} />
                ) : null}
              </View>
              {search || predicting ? (
                <IconButton
                  name="close-circle"
                  label={search ? "Clear search" : "Close suggestions"}
                  plain
                  onPress={() => {
                    if (search) changeSearch("");
                    else {
                      setPredicting(false);
                      searchInputRef.current?.blur();
                    }
                  }}
                />
              ) : null}
            </View>
          </SearchSurface>
        </CommerceBrowseHeader>
      }
    >
      <View style={styles.shell}>
        {entries.length > 0 && !searchOnly && !search && !predicting ? (
          <InvitationLink entry={entries[0]} onPress={invite.open} />
        ) : null}
        {invite.showing ? (
          <Invitation
            entries={entries}
            initial={0}
            onClose={invite.close}
            onOpen={(id) =>
              router.push({ pathname: "/offers/[id]", params: { id } })
            }
          />
        ) : null}
        <View style={styles.body}>
          {!searchOnly && !debounced ? (
            <ScrollView
              style={[styles.sidebar, !compactHeader && { width: 86 }]}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: insets.bottom + 112 }}
            >
              {shopDepartments.map((item) => {
                const selected = item.id === department;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={item.name}
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    onPress={() => selectDepartment(item.id)}
                    style={({ pressed }) => [
                      styles.railItem,
                      compact && { minHeight: 68, paddingVertical: 4 },
                      selected && styles.railSelected,
                      pressed && { opacity: 0.72 },
                    ]}
                  >
                    <View
                      style={[
                        styles.thumb,
                        compact && { width: 44, height: 44, borderRadius: 14 },
                        selected && { borderColor: colors.brandStrong },
                      ]}
                    >
                      <Image
                        source={departmentPhoto(item)}
                        contentFit="cover"
                        transition={0}
                        recyclingKey={item.id}
                        cachePolicy="memory-disk"
                        style={[
                          styles.categoryImage,
                          compact && {
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                          },
                        ]}
                        accessible={false}
                      />
                    </View>
                    <Text
                      numberOfLines={3}
                      style={[
                        styles.railText,
                        selected && {
                          color: colors.brandStrong,
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {item.id === "cheesecakes" ? "Cheese cakes" : item.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <View
            style={styles.productPane}
            onLayout={(event) => setPaneWidth(event.nativeEvent.layout.width)}
          >
            <View
              testID="shop-options"
              style={{ paddingHorizontal: 10, paddingTop: 6 }}
            >
              <View style={styles.listHeader}>
                <View style={styles.toolbar}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Choose categories, ${plainText(collection)}`}
                    onPress={() => setSheet("categories")}
                    style={({ pressed }) => [
                      styles.collection,
                      pressed && { opacity: 0.62 },
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={[styles.sectionTitle, { flexShrink: 1 }]}
                    >
                      {plainText(collection)}
                    </Text>
                    <Ionicons
                      name="chevron-down"
                      size={15}
                      color={colors.muted}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Filter by budget"
                    accessibilityState={{ selected: hasBudget }}
                    onPress={() => setSheet("filters")}
                    style={({ pressed }) => [
                      styles.tool,
                      (hasBudget || pressed) && {
                        backgroundColor: colors.brandLight,
                      },
                    ]}
                  >
                    <Ionicons
                      name="options-outline"
                      size={21}
                      color={hasBudget ? colors.brandStrong : colors.ink}
                    />
                  </Pressable>
                </View>
                <View style={styles.toolsRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Sort cakes"
                    accessibilityValue={{
                      text: shopSorts.find((item) => item.id === sort)?.label,
                    }}
                    onPress={() => setSheet("sort")}
                    style={({ pressed }) => [
                      styles.sortButton,
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <Ionicons
                      name="swap-vertical"
                      size={15}
                      color={colors.muted}
                    />
                    <Text style={[styles.sortLabel, { flexShrink: 1 }]}>
                      {shopSorts.find((item) => item.id === sort)?.label}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Browse deals & steals"
                    accessibilityState={{ selected: department === "deals" }}
                    onPress={() =>
                      selectDepartment(department === "deals" ? "all" : "deals")
                    }
                    style={({ pressed }) => [
                      styles.deals,
                      pressed && { opacity: 0.62 },
                    ]}
                  >
                    <Ionicons
                      name={
                        department === "deals"
                          ? "close-circle"
                          : "pricetag-outline"
                      }
                      size={15}
                      color={colors.brandStrong}
                    />
                    <Text style={styles.budgetText}>Deals</Text>
                  </Pressable>
                </View>
                {!debounced && selection.filters.length > 1 ? (
                  <ScrollView
                    key={department}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 7, paddingVertical: 3 }}
                  >
                    {selection.filters.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: subfilter === item.id }}
                        aria-selected={subfilter === item.id}
                        accessibilityLabel={
                          item.label + ("note" in item ? `. ${item.note}` : "")
                        }
                        onPress={() => setSubfilter(item.id)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                          minHeight: 44,
                          maxWidth: 158,
                          justifyContent: "center",
                          alignItems: "center",
                          gap: 1,
                          borderRadius: 14,
                          borderWidth: StyleSheet.hairlineWidth,
                          borderColor:
                            subfilter === item.id
                              ? colors.brandStrong
                              : colors.border,
                          backgroundColor:
                            subfilter === item.id
                              ? colors.brandLight
                              : colors.surface,
                        }}
                      >
                        <Text
                          style={{
                            color:
                              subfilter === item.id
                                ? colors.brandStrong
                                : colors.ink,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          {item.label}
                        </Text>
                        {"note" in item ? (
                          <Text
                            style={{
                              color: colors.muted,
                              fontSize: 10,
                              lineHeight: 14,
                            }}
                          >
                            {item.note}
                          </Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
                {hasBudget ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setBudget({})}
                    style={styles.clearBudget}
                  >
                    <Text style={styles.budgetText}>
                      Clear {budgetLabel} budget ×
                    </Text>
                  </Pressable>
                ) : null}
                {searchOnly && !debounced ? (
                  <View style={styles.suggestions}>
                    {(recentSearches.length
                      ? recentSearches.slice(0, 4)
                      : browseSearchIdeas
                    ).map((term) => (
                      <Chip
                        key={term}
                        label={term}
                        onPress={() => changeSearch(term)}
                      />
                    ))}
                  </View>
                ) : null}
                {suggestion && suggestion !== debounced ? (
                  <Pressable
                    onPress={() => changeSearch(suggestion)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.budgetText}>Try “{suggestion}”</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <ShopTools
              plan={plan}
              comparing={comparing}
              count={pair.length}
              open={() => setPlanning(true)}
              compare={() => {
                if (pair.length === 2) {
                  setShowPair(true);
                  return;
                }
                setComparing(!comparing);
                setPair([]);
              }}
            />
            {planning ? (
              <PlanSheet
                plan={plan}
                shortcut={planningShortcut}
                close={() => {
                  setPlanning(false);
                  setPlanningShortcut(undefined);
                }}
              />
            ) : null}
            {showPair ? (
              <CompareSheet
                pair={pair}
                close={() => setShowPair(false)}
                clear={() => {
                  setPair([]);
                  setShowPair(false);
                  setComparing(false);
                }}
              />
            ) : null}
            {closed || (plan && capacity.isError) ? (
              <Button
                size="sm"
                variant="outline"
                label={
                  expired
                    ? "Time has passed · Choose another"
                    : closed
                      ? "Time unavailable · Choose another"
                      : "Recheck time"
                }
                onPress={() => setPlanning(true)}
              />
            ) : plan ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit cake date and guest count"
                onPress={() => setPlanning(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 16,
                  paddingVertical: 7,
                }}
              >
                <Ionicons
                  name={
                    plan.mode === "pickup"
                      ? "storefront-outline"
                      : "bicycle-outline"
                  }
                  size={16}
                  color={colors.brandStrong}
                />
                <Text
                  style={{
                    flex: 1,
                    color: colors.muted,
                    fontSize: 12,
                    lineHeight: 17,
                  }}
                >
                  {rows.length}
                  {products.hasNextPage ? "+" : ""}{" "}
                  {rows.length === 1 && !products.hasNextPage
                    ? "match"
                    : "matches"}{" "}
                  · {plan.mode === "pickup" ? "Pickup" : "Delivery"}
                  {plan.guests ? ` · ${plan.guests} guests` : ""}
                  {plan.eggless ? " / Eggless" : ""}
                  {pricingPlan
                    ? " / Checking size prices"
                    : pricingUnavailable
                      ? " / Confirm size prices on the cake"
                      : customer && capacity.isPending
                        ? " · Checking times…"
                        : !validRequestTime(plan.time, true, now)
                          ? " · Custom cakes need 24 hours"
                          : " · Confirm availability at checkout"}
                </Text>
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  Edit
                </Text>
              </Pressable>
            ) : null}
            <FlatList
              key={columns}
              testID="shop-products"
              ref={listRef}
              style={{ flex: 1 }}
              data={rows}
              numColumns={columns}
              columnWrapperStyle={columns > 1 ? { gap: productGap } : undefined}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderProduct}
              contentContainerStyle={[
                styles.content,
                {
                  paddingHorizontal: paneGutter + inset,
                  paddingBottom: insets.bottom + 128,
                },
              ]}
              ItemSeparatorComponent={() => (
                <View style={{ height: productGap }} />
              )}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              onScrollBeginDrag={checkScrollPerformance}
              initialNumToRender={compact ? 4 : 6}
              maxToRenderPerBatch={
                lite ? 2 : compact || Platform.OS === "android" ? 3 : 6
              }
              updateCellsBatchingPeriod={lite ? 35 : 50}
              windowSize={5}
              removeClippedSubviews={Platform.OS === "android"}
              refreshing={pulling}
              onRefresh={async () => {
                if (pulling || products.isFetchingNextPage) return;
                setPulling(true);
                try {
                  await Promise.allSettled([
                    products.refetch({ cancelRefetch: false }),
                    needIdeas && ideas.refetch({ cancelRefetch: false }),
                  ]);
                } finally {
                  setPulling(false);
                }
              }}
              onEndReachedThreshold={0.5}
              onEndReached={() => {
                if (plan && !closed && products.hasNextPage) {
                  setMatchTarget(rows.length + 12);
                  return;
                }
                if (
                  !closed &&
                  products.hasNextPage &&
                  !products.isFetching &&
                  !products.isError
                )
                  void products.fetchNextPage();
              }}
              ListHeaderComponent={
                alternatives && rows.length ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={{
                      color: colors.ink,
                      fontSize: 14,
                      fontWeight: "700",
                      marginBottom: 10,
                    }}
                  >
                    {alternatives.related
                      ? "Closest matches"
                      : "Other cakes to explore"}
                  </Text>
                ) : undefined
              }
              ListEmptyComponent={
                products.isPending ||
                (plan && products.isFetchingNextPage) ||
                (needIdeas && ideas.isPending) ? (
                  <SearchLoading />
                ) : !closed &&
                  (products.isError || (needIdeas && ideas.isError)) ? (
                  <SignatureIdeas
                    term={debounced}
                    retry={() => {
                      void products.refetch();
                      if (needIdeas) void ideas.refetch();
                    }}
                  />
                ) : products.isError ? (
                  <Feedback
                    error={products.error}
                    onRetry={() => void products.refetch()}
                  />
                ) : (
                  <View style={styles.empty}>
                    <BakeryArt kind="search" size={84} />
                    <Text style={styles.sectionTitle}>
                      {department === "cookies"
                        ? "No cookies in this selection"
                        : department === "accessories"
                          ? "No accessories in this selection"
                          : "No cakes in this selection"}
                    </Text>
                    <Text style={styles.sortLabel}>
                      {plan
                        ? "Try another time or set guests to Any to see cakes without listed servings."
                        : department === "cheesecakes" && subfilter !== "all"
                          ? "No cakes have this preparation time listed yet. Browse All cheesecakes or contact us."
                          : "Try a wider budget or another collection."}
                    </Text>
                    <Button
                      label="Reset filters"
                      variant="outline"
                      onPress={() => {
                        useCakePlan.setState({ plan: undefined });
                        setBudget({});
                        selectDepartment("all");
                      }}
                    />
                  </View>
                )
              }
              ListFooterComponent={
                products.isFetchingNextPage ? (
                  <ActivityIndicator
                    style={{ padding: 20 }}
                    color={tokens.color.brandStrong}
                  />
                ) : products.isError && rows.length ? (
                  <Feedback
                    error={products.error}
                    onRetry={() =>
                      void (products.isFetchNextPageError
                        ? products.fetchNextPage()
                        : products.refetch())
                    }
                  />
                ) : rows.length && !products.hasNextPage ? (
                  <Text style={styles.endNote}>
                    You've seen this selection. Explore another collection.
                  </Text>
                ) : undefined
              }
            />
          </View>
        </View>
      </View>
      {sheet ? (
        <ShopOptionsSheet
          mode={sheet}
          value={{ department, subfilter, sort, budget, category }}
          categories={(categoryList.data ?? []).filter(
            (item) => !hasPhotoDepartment(item.id),
          )}
          onClose={() => setSheet(null)}
          onApply={(value) => {
            setSort(value.sort);
            setBudget(value.budget);
            if (sheet === "categories") {
              selectDepartment(value.department);
              setSubfilter(value.subfilter);
              setCategory(value.category);
            }
          }}
        />
      ) : null}
    </Screen>
  );
}

const baseStyles = StyleSheet.create({
  shell: {
    flex: 1,
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    backgroundColor: tokens.color.surface,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  searchGlass: {
    ...searchStyles.frame,
    overflow: "hidden",
    borderColor: tokens.color.border,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: searchHeight,
    paddingRight: 6,
    backgroundColor: "transparent",
  },
  searchInput: {
    ...searchStyles.field,
    color: tokens.color.ink,
  },
  body: { flex: 1, flexDirection: "row" },
  sidebar: {
    width: 74,
    flexGrow: 0,
    backgroundColor: tokens.color.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: tokens.color.border,
  },
  thumb: {
    width: 50,
    height: 50,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  categoryImage: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: tokens.color.background,
  },
  railItem: {
    minHeight: 78,
    paddingVertical: 6,
    paddingHorizontal: 3,
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 3,
    marginVertical: 2,
    borderRadius: 16,
  },
  railSelected: { backgroundColor: tokens.color.brandLight },
  railText: {
    fontSize: 11,
    lineHeight: 14,
    color: tokens.color.muted,
    textAlign: "center",
  },
  productPane: { flex: 1, backgroundColor: tokens.color.background },
  content: { padding: 10, flexGrow: 1 },
  listHeader: {
    paddingBottom: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
  },
  toolbar: { flexDirection: "row", alignItems: "center", gap: 6 },
  collection: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  tool: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: tokens.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.color.border,
  },
  toolsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sortButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 44,
  },
  deals: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "800",
    color: tokens.color.ink,
    letterSpacing: -0.4,
  },
  sortLabel: { fontSize: 12, lineHeight: 17, color: tokens.color.muted },
  budgetText: {
    fontSize: 11,
    fontWeight: "700",
    color: tokens.color.brandStrong,
  },
  clearBudget: {
    minHeight: 30,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  suggestions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  empty: {
    padding: 14,
    gap: 15,
    borderRadius: 16,
    backgroundColor: tokens.color.surface,
  },
  endNote: {
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    paddingVertical: 24,
    color: tokens.color.muted,
  },
});

function suggestedSize(item: StoreProduct, guests: number) {
  const size = cakeSizes(item).find(
    (row) => row.serves && Number(row.serves.split("–").pop()) >= guests,
  );
  return size
    ? size.size + " · Serves " + size.serves
    : "Serves " + confirmedServings(item);
}
