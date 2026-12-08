import { CakeCityLoader as ActivityIndicator } from "@/components/ui/CakeCityLoader";
import { useAuth } from "@/auth/AuthProvider";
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
import { Text, brandFontFamily } from "@/components/ui/Typography";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Chip,
  CommerceBrowseHeader,
  Feedback,
  IconButton,
  ProductTile,
  Screen,
} from "@/components/ui/Commerce";
import { GlassSurface } from "@/components/storefront/GlassSurface";
import { Button } from "@/components/ui/Button";
import { SearchLoading } from "./SearchLoading";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { plainText, type StoreProduct } from "./contracts";
import { CATALOGUE_GC_TIME_MS, CATALOGUE_STALE_TIME_MS, shopApi } from "./api";
import { suggestedSearchTerm, browseSearchIdeas } from "./search-intelligence";
import { selectRecentSearches, usePreferences } from "./store";
import { shopSorts, type ShopSort, parseBudget } from "./shop-browse";
import { ShopOptionsSheet, type ShopSheetMode } from "./ShopOptionsSheet";

import { HeaderActions } from "@/components/storefront/HeaderActions";
import { SearchPredictions } from "./SearchPredictions";
import { TestProductTile } from "./TestProductTile";
import { BrandLogo } from "@/components/BrandLogo";
import {
  shopDepartments,
  departmentForCategory,
  matchesShopSelection,
  type ShopDepartmentId,
} from "./shop-departments";
type CatalogueEntry = StoreProduct | { id: "staff-test"; kind: "test" };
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
  const styles = useThemedStyles(baseStyles);
  const compactHeader = useWindowDimensions().width < 400;
  const { customer } = useAuth();
  const canTest =
    !!customer &&
    ["admin", "staff", "ecommerce_manager"].includes(customer.role);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{
    category?: string;
    categoryName?: string;
    search?: string;
    searchRequest?: string;
    department?: string;
    focus?: string;
  }>();
  const insets = useSafeAreaInsets();
  const searchInputRef = useRef<TextInputInstance>(null);
  const listRef = useRef<FlatList<CatalogueEntry>>(null);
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
  const [paneWidth, setPaneWidth] = useState(0);
  const [category, setCategory] = useState<number | undefined>();
  const [sort, setSort] = useState<ShopSort>("price-asc");
  const [sheet, setSheet] = useState<ShopSheetMode | null>(null);
  const [budget, setBudget] = useState<Partial<ReturnType<typeof parseBudget>>>(
    {},
  );
  const rememberSearch = usePreferences((s) => s.search);
  const recentSearches = usePreferences(selectRecentSearches);
  const categoryList = useQuery({
    queryKey: ["catalogue", "categories"],
    queryFn: ({ signal }) => shopApi.categories(signal),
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
      Number.isSafeInteger(selected) && selected > 0 ? selected : undefined,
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
          perPage: 24,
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
        signal,
      ),
    getNextPageParam: (last) => last.nextPage,
    staleTime: CATALOGUE_STALE_TIME_MS,
    gcTime: CATALOGUE_GC_TIME_MS,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
  const rows = useMemo(
    () =>
      [
        ...new Map(
          (products.data?.pages.flatMap((page) => page.data) ?? []).map(
            (product) => [product.id, product],
          ),
        ).values(),
      ].filter((product) =>
        debounced ? true : matchesShopSelection(product, department, subfilter),
      ),
    [products.data, department, subfilter, debounced],
  );
  const hasBudget =
    budget.minimumKes !== undefined || budget.maximumKes !== undefined;
  const budgetLabel = hasBudget
    ? `${budget.minimumKes ?? 0}${budget.maximumKes === undefined ? "+" : `–${budget.maximumKes}`} KSh`
    : "Your budget";
  const suggestion = suggestedSearchTerm(debounced);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [department, category, subfilter, debounced, budget, sort]);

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
              <BrandLogo width={searchOnly ? (compactHeader ? 40 : 60) : 100} />
            </View>
          }
        >
          <GlassSurface opaque interactive style={styles.searchGlass}>
            <View style={styles.search}>
              <IconButton
                name="search-outline"
                label="Search products"
                plain
                onPress={submitSearch}
              />
              <TextInput
                ref={searchInputRef}
                value={search}
                onChangeText={(value) => {
                  changeSearch(value);
                  setPredicting(true);
                }}
                onFocus={() => setPredicting(true)}
                placeholder="Search cakes, flavours, occasions"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Search Cake City"
                autoFocus={searchOnly || params.focus === "1"}
                maxLength={120}
                returnKeyType="search"
                autoCorrect={false}
                onSubmitEditing={submitSearch}
                style={styles.searchInput}
              />
              {search ? (
                <IconButton
                  name="close-circle"
                  label="Clear search"
                  plain
                  onPress={() => changeSearch("")}
                />
              ) : null}
            </View>
          </GlassSurface>
        </CommerceBrowseHeader>
      }
    >
      <View style={styles.shell}>
        <View style={styles.body}>
          {!searchOnly && !debounced ? (
            <ScrollView
              style={styles.sidebar}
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
                    style={[styles.railItem, selected && styles.railSelected]}
                  >
                    <Image
                      source={{ uri: item.image }}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      style={styles.categoryImage}
                      accessibilityLabel={item.name}
                    />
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
              style={{ paddingHorizontal: 10, paddingTop: 10 }}
            >
              <View style={styles.listHeader}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                >
                  {(
                    [
                      {
                        id: "filters",
                        label: "Filters",
                        icon: "options-outline",
                        active: hasBudget,
                      },
                      {
                        id: "categories",
                        label: "Categories",
                        icon: "grid-outline",
                        active: department !== "all",
                      },
                      {
                        id: "sort",
                        label: "Sort",
                        icon: "swap-vertical-outline",
                        active: sort !== "popular",
                      },
                      {
                        id: "deals",
                        label: "Deals & Steals",
                        icon: "pricetag-outline",
                        active: department === "deals",
                      },
                    ] as const
                  ).map((item) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={
                        item.id === "filters"
                          ? "Filter by budget"
                          : item.id === "sort"
                            ? "Sort cakes"
                            : item.id === "categories"
                              ? "Choose categories"
                              : "Browse deals & steals"
                      }
                      accessibilityState={{ selected: item.active }}
                      aria-selected={item.active}
                      onPress={() =>
                        item.id === "deals"
                          ? selectDepartment(
                              department === "deals" ? "all" : "deals",
                            )
                          : setSheet(item.id)
                      }
                      style={{
                        minHeight: 44,
                        paddingHorizontal: 13,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: item.active
                          ? colors.brandStrong
                          : colors.border,
                        backgroundColor: item.active
                          ? colors.brandLight
                          : colors.surface,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 7,
                      }}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={item.active ? colors.brandStrong : colors.ink}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "700",
                          color: item.active ? colors.brandStrong : colors.ink,
                        }}
                      >
                        {item.label}
                      </Text>
                      {item.active ? (
                        <View
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: 3,
                            backgroundColor: colors.action,
                          }}
                        />
                      ) : null}
                    </Pressable>
                  ))}
                </ScrollView>

                {!debounced ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                      gap: 10,
                      paddingHorizontal: 4,
                      paddingVertical: 4,
                    }}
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
                          paddingHorizontal: 19,
                          paddingVertical: 10,
                          minHeight: 56,
                          maxWidth: 155,
                          justifyContent: "center",
                          alignItems: "center",
                          gap: 3,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor:
                            subfilter === item.id
                              ? colors.brand
                              : colors.border,
                          backgroundColor:
                            subfilter === item.id
                              ? colors.brandLight
                              : colors.surface,
                          shadowColor: colors.brand,
                          shadowOpacity: subfilter === item.id ? 0.15 : 0,
                          shadowRadius: 9,
                          shadowOffset: { width: 0, height: 3 },
                          elevation: subfilter === item.id ? 2 : 0,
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
                {sort !== "popular" ? (
                  <Text style={styles.sortLabel}>
                    {shopSorts.find((item) => item.id === sort)!.label}
                  </Text>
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
                      : browseSearchIdeas.slice(0, 4)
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
            <FlatList
              testID="shop-products"
              ref={listRef}
              style={{ flex: 1 }}
              data={
                canTest &&
                department === "all" &&
                (!debounced || /\btest\b|testcake/i.test(debounced)) &&
                !hasBudget
                  ? [{ id: "staff-test", kind: "test" } as const, ...rows]
                  : rows
              }
              numColumns={2}
              columnWrapperStyle={{ gap: 12 }}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) =>
                item.id === "staff-test" ? (
                  <TestProductTile width={Math.max(0, (paneWidth - 40) / 2)} />
                ) : (
                  <ProductTile
                    product={item as StoreProduct}
                    compact
                    width={Math.max(0, (paneWidth - 40) / 2)}
                  />
                )
              }
              contentContainerStyle={[
                styles.content,
                { paddingBottom: insets.bottom + 128 },
              ]}
              ItemSeparatorComponent={() => <View style={{ height: 18 }} />}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              initialNumToRender={6}
              maxToRenderPerBatch={6}
              windowSize={5}
              removeClippedSubviews={Platform.OS === "android"}
              refreshing={false}
              onRefresh={() => {
                void products.refetch();
              }}
              onEndReachedThreshold={0.5}
              onEndReached={() => {
                if (
                  products.hasNextPage &&
                  !products.isFetching &&
                  !products.isError
                )
                  void products.fetchNextPage();
              }}
              ListHeaderComponent={
                rows.length &&
                products.isFetching &&
                !products.isFetchingNextPage ? (
                  <SearchLoading compact />
                ) : undefined
              }
              ListEmptyComponent={
                products.isPending ? (
                  <SearchLoading />
                ) : products.isError ? (
                  <Feedback
                    error={products.error}
                    onRetry={() => void products.refetch()}
                  />
                ) : (
                  <View style={styles.empty}>
                    <Text style={styles.sectionTitle}>
                      {department === "cookies"
                        ? "No cookies in this selection"
                        : department === "accessories"
                          ? "No accessories in this selection"
                          : "No cakes in this selection"}
                    </Text>
                    <Text style={styles.sortLabel}>
                      {department === "cheesecakes" && subfilter !== "all"
                        ? "No cakes have this preparation time listed yet. Browse All cheesecakes or contact us."
                        : department === "cupcakes" && subfilter === "filled"
                          ? "No filled cupcakes are currently listed. Try Plain or Frosted."
                          : "Try a wider budget or another collection."}
                    </Text>
                    <Button
                      label="Reset filters"
                      variant="outline"
                      onPress={() => {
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
          categories={categoryList.data ?? []}
          onClose={() => setSheet(null)}
          onApply={(value) => {
            setSort(value.sort);
            setBudget(value.budget);
            if (sheet === "categories") {
              selectDepartment(value.department);
              setSubfilter(value.subfilter);
              setCategory(value.category);
            }
            setSheet(null);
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
    backgroundColor: "#FFFFFF",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.7,
    color: tokens.color.ink,
  },
  searchGlass: {
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 13,
    minHeight: 48,
    gap: 9,
    backgroundColor: "transparent",
  },
  searchInput: {
    fontFamily: brandFontFamily,
    flex: 1,
    minWidth: 0,
    height: 48,
    fontSize: 13,
    color: tokens.color.ink,
  },
  departments: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
  },
  departmentContent: { paddingHorizontal: 12, gap: 8 },
  body: { flex: 1, flexDirection: "row" },
  sidebar: {
    width: 74,
    flexGrow: 0,
    backgroundColor: tokens.color.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: tokens.color.border,
  },
  categoryImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
  },
  railItem: {
    minHeight: 86,
    paddingVertical: 10,
    paddingHorizontal: 5,
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  railSelected: {
    borderLeftColor: tokens.color.brandStrong,
    backgroundColor: tokens.color.brandLight,
  },
  railText: {
    fontSize: 11,
    lineHeight: 14,
    color: tokens.color.muted,
    textAlign: "center",
  },
  productPane: { flex: 1, backgroundColor: tokens.color.background },
  content: { padding: 14, flexGrow: 1 },
  listHeader: {
    gap: 10,
    paddingTop: 0,
    paddingBottom: 10,
    backgroundColor: tokens.color.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
  },
  banner: {
    height: 142,
    borderRadius: 26,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
  },
  bannerCopy: { flex: 1, paddingLeft: 13, zIndex: 1 },
  eyebrow: {
    fontSize: 7,
    lineHeight: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: tokens.color.brandStrong,
  },
  bannerTitle: {
    fontSize: 19,
    lineHeight: 22,
    fontWeight: "800",
    letterSpacing: -0.6,
    marginTop: 9,
    color: tokens.color.cocoa,
  },
  bannerSubtitle: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 8,
    color: tokens.color.muted,
  },
  bannerImage: { width: "43%", height: 128 },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "800",
    color: tokens.color.ink,
    letterSpacing: -0.4,
  },
  filterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  sortLabel: { fontSize: 11, lineHeight: 17, color: tokens.color.muted },
  budgetButton: {
    minHeight: 36,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 9,
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EADFE5",
  },
  budgetActive: {
    backgroundColor: tokens.color.brandLight,
    borderColor: tokens.color.brandStrong,
  },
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
  empty: { padding: 14, gap: 15, borderRadius: 16, backgroundColor: "#FFFFFF" },
  endNote: {
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    paddingVertical: 24,
    color: tokens.color.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(25,15,22,0.4)",
    justifyContent: "flex-end",
  },
  dismissArea: { flex: 1 },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    gap: 18,
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  budgetInputs: { flexDirection: "row", gap: 14 },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: tokens.color.cocoa,
    marginBottom: 8,
  },
  budgetInput: {
    borderWidth: 1,
    borderColor: tokens.color.borderStrong,
    borderRadius: 13,
    height: 48,
    paddingHorizontal: 13,
    fontSize: 16,
    color: tokens.color.ink,
    backgroundColor: "#FCFAFC",
  },
  error: { color: tokens.color.error, fontSize: 13 },
});
