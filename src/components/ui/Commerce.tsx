import { TypingScrollView } from "./TypingScrollView";
import { ToastMessage } from "./ToastMessage";
import { MessageSurface } from "./MessageSurface";
import { LoadingBar } from "./LoadingBar";
import { BrandLogo } from "@/components/BrandLogo";
import { NeonDiyShortcut } from "@/components/storefront/NeonDiyShortcut";
import {
  isPinkSimbaPackage,
  catalogueSelectionSize,
} from "@/features/commerce/catalogue-kind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  Component,
  createContext,
  ErrorInfo,
  memo,
  PropsWithChildren,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  StyleProp,
  View,
  ViewStyle,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";
import { trackCommerceEvent } from "@/observability/commerce-events";
import { performHaptic } from "@/design";
import { useReducedMotion } from "@/design";
import { GlassSurface } from "@/components/storefront/GlassSurface";
import { Button } from "./Button";
import {
  plainText,
  productPrice,
  money,
  type StoreProduct,
} from "@/features/commerce/contracts";
import {
  selectSavedSlugs,
  useBag,
  usePreferences,
} from "@/features/commerce/store";
import { CakeArtwork } from "./ReferenceArtwork";
import { useAuth } from "@/auth/AuthProvider";
export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: tokens.color.background },
  content: {
    padding: 16,
    gap: 20,
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    paddingBottom: 32,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  spread: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: tokens.color.ink,
  },
  heading: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    letterSpacing: -0.35,
    color: tokens.color.ink,
  },
  body: { fontSize: 14, lineHeight: 21, color: tokens.color.muted },
  label: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    color: tokens.color.ink,
  },
  eyebrow: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: tokens.color.brandStrong,
  },
  panel: {
    padding: 16,
    gap: 12,
    borderRadius: 18,
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: tokens.color.border,
    ...tokens.shadow.subtle,
  },
  line: { height: 1, backgroundColor: tokens.color.border },
  chip: {
    overflow: "hidden",
    minHeight: 40,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  chipActive: {
    borderColor: tokens.color.brandStrong,
    backgroundColor: tokens.color.brandLight,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
});
const baseUi = ui;

export function IconButton({
  name,
  label,
  onPress,
  badge,
  plain = false,
}: {
  name: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badge?: number;
  plain?: boolean;
}) {
  const themed = useThemedStyles(ui);
  const { colors } = useTheme();
  const back = name === "arrow-back" || name === "chevron-back";
  const reduceMotion = useReducedMotion();
  const badgeScale = useRef(new Animated.Value(1)).current;
  const previousBadge = useRef(badge);
  useEffect(() => {
    const increased = (badge ?? 0) > (previousBadge.current ?? 0);
    previousBadge.current = badge;
    if (!increased || reduceMotion) return;
    const animation = Animated.sequence([
      Animated.timing(badgeScale, {
        toValue: 1.15,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(badgeScale, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => {
      animation.stop();
      badgeScale.setValue(1);
    };
  }, [badge, reduceMotion, badgeScale]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        themed.icon,
        (plain || back) && {
          backgroundColor: pressed ? colors.surfaceRaised : "transparent",
          borderWidth: 0,
        },
        back && { borderRadius: 22 },
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      <Ionicons
        name={
          back ? (Platform.OS === "ios" ? "chevron-back" : "arrow-back") : name
        }
        size={back ? 24 : 22}
        color={colors.ink}
      />
      {badge ? (
        <Animated.View
          style={{
            position: "absolute",
            right: -3,
            top: -4,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: colors.action,
            paddingHorizontal: 4,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: badgeScale }],
          }}
        >
          <Text
            style={{
              color: "white",
              fontSize: 10,
              lineHeight: 14,
              fontWeight: "800",
            }}
          >
            {badge}
          </Text>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}
export function BagButton() {
  const count = useBag((s) => s.lines.reduce((n, l) => n + l.quantity, 0));
  return (
    <IconButton
      name="bag-handle-outline"
      label={"Shopping bag, " + count + " items"}
      badge={count}
      onPress={() => {
        trackCommerceEvent("cart_viewed", { item_count: count });
        router.navigate("/cart");
      }}
    />
  );
}
/** Customer essentials never appear in department-only workspaces. */
export function CustomerBagButton() {
  const { customer } = useAuth();
  return customer?.role === "customer" ? <BagButton /> : null;
}
/**
 * Persistent browsing chrome for the catalogue surfaces. It intentionally
 * lives outside each screen's scrolling list: the search affordance and bag
 * are always one tap away, rather than disappearing with the first products.
 * Consumers own the brand/title treatment and the actual search control so
 * Home can stay lightweight while Shop keeps its native TextInput.
 */
export function CommerceBrowseHeader({
  brand,
  children,
  right,
  suggestions,
}: {
  brand: ReactNode;
  children: ReactNode;
  right?: ReactNode;
  suggestions?: ReactNode;
}) {
  const browseHeader = useThemedStyles(browseHeaderStyles);
  const { colors } = useTheme();
  return (
    <View
      style={[
        browseHeader.shell,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
    >
      <View style={browseHeader.topRow}>
        <View style={browseHeader.brand}>{brand}</View>
        <NeonDiyShortcut />
        <View style={browseHeader.actions}>{right ?? <BagButton />}</View>
      </View>
      {children ? (
        <View style={browseHeader.search}>
          <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
          {right ? <BagButton /> : null}
        </View>
      ) : null}
      {suggestions}
    </View>
  );
}

const browseHeaderStyles = StyleSheet.create({
  shell: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 4 : 6,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 2,
  },
  topRow: {
    minHeight: Platform.OS === "android" ? 52 : 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brand: { flex: 1, minWidth: 0 },
  actions: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 1,
  },
  search: { width: "100%", flexDirection: "row", alignItems: "center", gap: 8 },
});

export function Screen({
  title,
  subtitle,
  children,
  back = false,
  right,
  header,
  scroll = true,
  contentStyle,
  scrollRef,
  backgroundColor,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  back?: boolean;
  right?: ReactNode;
  header?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  scrollRef?: import("react").Ref<import("react-native").ScrollViewInstance>;
}) {
  const insets = useSafeAreaInsets();
  const themed = useThemedStyles(ui);
  const { colors } = useTheme();
  // Small phones keep whole words in the title instead of breaking mid-word.
  const narrow = useWindowDimensions().width < 400;
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[themed.page, backgroundColor ? { backgroundColor } : undefined]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {header ?? (
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: Platform.OS === "android" ? 4 : 6,
              paddingBottom: 10,
              gap: 8,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.border,
              backgroundColor: backgroundColor ?? colors.surface,
              maxWidth: 900,
              width: "100%",
              alignSelf: "center",
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                {back ? (
                  <IconButton
                    name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
                    plain
                    label="Go back"
                    onPress={() =>
                      router.canGoBack()
                        ? router.back()
                        : router.replace("/home")
                    }
                  />
                ) : null}
                <BrandLogo width={back || narrow ? 48 : 84} />
              </View>
              <NeonDiyShortcut />
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                  gap: 6,
                }}
              >
                {right === undefined ? null : right}
                <CustomerBagButton />
              </View>
            </View>
            {title || subtitle ? (
              <View style={{ gap: 4 }}>
                {title ? (
                  <Text
                    accessibilityRole="header"
                    style={[
                      themed.title,
                      {
                        fontSize: narrow ? 23 : 26,
                        lineHeight: narrow ? 29 : 32,
                        fontWeight: Platform.OS === "android" ? "600" : "700",
                      },
                    ]}
                  >
                    {title}
                  </Text>
                ) : null}
                {subtitle ? <Text style={themed.body}>{subtitle}</Text> : null}
              </View>
            ) : null}
          </View>
        )}
        {scroll ? (
          <TypingScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={[
              ui.content,
              { paddingBottom: Math.max(112, insets.bottom + 96) },
              contentStyle,
            ]}
          >
            {children}
          </TypingScrollView>
        ) : (
          children
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Section({
  title,
  action,
  onPress,
  compact = false,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
  compact?: boolean;
}) {
  const themed = useThemedStyles(ui);
  const { colors } = useTheme();
  return (
    <View style={ui.spread}>
      <Text accessibilityRole="header" style={[themed.heading, { flex: 1 }]}>
        {title}
      </Text>
      {action && onPress ? (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          hitSlop={compact ? 5 : 0}
          style={{ minHeight: compact ? 34 : 44, justifyContent: "center" }}
        >
          <Text style={[ui.label, { fontSize: 13, color: colors.brandStrong }]}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
export function Chip({
  label,
  selected,
  onPress,
  filled = false,
  compact = false,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  filled?: boolean;
  compact?: boolean;
}) {
  const themed = useThemedStyles(ui);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      hitSlop={compact ? 6 : 2}
      style={[
        themed.chip,
        compact && {
          minHeight: 32,
          paddingVertical: 5,
          paddingHorizontal: 19,
          borderRadius: 10,
        },
        selected && themed.chipActive,
        selected && filled && { backgroundColor: colors.action },
      ]}
    >
      <Text
        style={[
          ui.label,
          {
            fontSize: 13,
            fontWeight: selected ? "600" : "400",
            color:
              selected && filled
                ? "#FFFFFF"
                : selected
                  ? colors.brandStrong
                  : colors.ink,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Notice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  const themed = useThemedStyles(ui);
  const { colors } = useTheme();
  return (
    <MessageSurface
      accessibilityRole={error ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={[
        themed.panel,
        {
          backgroundColor: error ? colors.errorLight : colors.accentLight,
          borderWidth: 0,
          padding: 14,
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 10,
          borderRadius: Platform.OS === "ios" ? 24 : 12,
        },
      ]}
    >
      <Ionicons
        name={error ? "alert-circle-outline" : "information-circle-outline"}
        size={20}
        color={error ? colors.error : colors.accentStrong}
      />
      <Text
        style={[
          ui.body,
          { flex: 1, color: error ? colors.error : colors.accentStrong },
        ]}
      >
        {message}
      </Text>
    </MessageSurface>
  );
}
export function Feedback({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading?: boolean;
  error?: unknown;
  empty?: string;
  onRetry?: () => void;
}) {
  const ui = useThemedStyles(baseUi);
  const { colors } = useTheme();
  if (loading) return <LoadingBar label="Loading Cake City" />;
  if (error)
    return (
      <GlassSurface style={ui.panel}>
        <Ionicons name="cloud-offline-outline" size={32} color={colors.cocoa} />
        <Text style={ui.heading}>Unable to load</Text>
        <Text style={ui.body}>
          {error instanceof Error
            ? error.message
            : "This information could not be loaded."}
        </Text>
        {onRetry ? (
          <Button variant="outline" label="Try again" onPress={onRetry} />
        ) : null}
      </GlassSurface>
    );
  if (empty)
    return (
      <GlassSurface style={[ui.panel, { paddingVertical: 32 }]}>
        <Ionicons
          name="sparkles-outline"
          size={34}
          color={colors.brandStrong}
        />
        <Text style={ui.heading}>{empty}</Text>
        <Text style={ui.body}>Your next celebration starts here.</Text>
      </GlassSurface>
    );
  return null;
}
export function AccountRequired({ children }: PropsWithChildren) {
  const ui = useThemedStyles(baseUi);
  const { colors } = useTheme();
  const { customer, restoring } = useAuth();
  if (restoring) return <Feedback loading />;
  if (!customer)
    return (
      <GlassSurface style={ui.panel}>
        <Ionicons
          name="person-circle-outline"
          size={42}
          color={colors.brandStrong}
        />
        <Text style={ui.heading}>A little more personal.</Text>
        <Text style={ui.body}>
          Sign in to keep your cakes, addresses, rewards and celebrations
          together.
        </Text>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
        <Button
          variant="ghost"
          label="Create an account"
          onPress={() => router.push("/register")}
        />
      </GlassSurface>
    );
  return children;
}
export function FavouriteButton({
  product,
  small = false,
  diameter,
}: {
  product: StoreProduct;
  small?: boolean;
  diameter?: number;
}) {
  const toast = useToast();
  const { colors } = useTheme();
  const { customer } = useAuth();
  const saved = usePreferences(selectSavedSlugs);
  const toggle = usePreferences((state) => state.toggleSavedProduct);
  const selected = (saved ?? []).includes(product.slug);
  const reduceMotion = useReducedMotion();
  const heartScale = useRef(new Animated.Value(1)).current;
  useEffect(() => () => heartScale.stopAnimation(), [heartScale]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        (selected ? "Remove " : "Save ") +
        plainText(product.name) +
        (selected ? " from favourites" : " to favourites")
      }
      accessibilityState={{ selected }}
      aria-selected={selected}
      hitSlop={6}
      onPress={(event) => {
        event.stopPropagation();
        trackCommerceEvent("product_favorited", {
          product_id: product.id,
          saved: !selected,
        });
        toggle(product.slug);
        if (!selected && !reduceMotion) {
          heartScale.stopAnimation();
          Animated.sequence([
            Animated.timing(heartScale, {
              toValue: 1.2,
              duration: 100,
              useNativeDriver: true,
            }),
            Animated.timing(heartScale, {
              toValue: 1,
              duration: 160,
              useNativeDriver: true,
            }),
          ]).start();
        }
        void performHaptic(selected ? "toggleOff" : "toggleOn");
        toast(
          selected
            ? "Removed from My cakes."
            : customer
              ? "Saved to My cakes."
              : "Saved. Sign in to keep it with your account.",
        );
      }}
      style={{
        width: diameter ?? (small ? 29 : 35),
        height: diameter ?? (small ? 29 : 35),
        borderRadius: 30,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View style={{ transform: [{ scale: heartScale }] }}>
        <Ionicons
          name={selected ? "heart" : "heart-outline"}
          size={small ? 17 : 20}
          color={selected ? colors.brandStrong : colors.cocoa}
        />
      </Animated.View>
    </Pressable>
  );
}

const PRODUCT_TILE_CANVAS = "#FFFFFF";

export const ProductTile = memo(function ProductTile({
  product,
  width,
  onPress,
  compact = false,
  layout = "card",
  onReorder,
  reordering = false,
  reorderDisabled = false,
}: {
  product: StoreProduct;
  width?: number;
  onPress?: () => void;
  compact?: boolean;
  layout?: "card" | "row";
  onReorder?: () => void;
  reordering?: boolean;
  reorderDisabled?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const tileStyles = useThemedStyles(productTileStyles);
  const horizontal = layout === "row";
  const price = productPrice(product);
  const addToBag = useBag((state) => state.add);
  const toast = useToast();
  const category = product.categories[0]?.name
    ? plainText(product.categories[0].name)
    : "Cake City";
  const partyPackage = isPinkSimbaPackage(product);
  const quickAddAllowed =
    !partyPackage &&
    product.type === "simple" &&
    product.variations.length === 0 &&
    product.is_in_stock &&
    product.is_purchasable &&
    price !== null;
  const quickAddSize = catalogueSelectionSize(product);
  const openProduct = (chooseOptions = false) => {
    trackCommerceEvent("product_viewed", {
      product_id: product.id,
      source: compact ? "product_rail" : "product_grid",
    });
    if (onPress && !chooseOptions) {
      onPress();
      return;
    }
    router.push({
      pathname: "/product/[id]",
      params: {
        id: String(product.id),
        slug: product.slug,
        ...(chooseOptions
          ? { options: "1", optionsRequest: String(Date.now()) }
          : {}),
      },
    });
  };
  const quickAdd = () => {
    if (!quickAddAllowed || price === null) return;
    addToBag({
      key: "",
      product_id: product.id,
      slug: product.slug,
      name: plainText(product.name),
      image: product.images[0]?.src ?? null,
      price,
      quantity: 1,
      selection: {
        size: quickAddSize,
        message: "",
        add_ons: [],
      },
    });
    trackCommerceEvent("quick_add", { product_id: product.id });
    void performHaptic("addToCart");
    toast("Added to your bag.");
  };
  return (
    <GlassSurface
      style={{
        width,
        flex: horizontal || width ? undefined : 1,
        minWidth: 0,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: compact ? 16 : 26,
        ...tokens.shadow.subtle,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          plainText(product.name) + (price !== null ? ", " + money(price) : "")
        }
        onPress={() => openProduct()}
        style={({ pressed }) => ({
          opacity: pressed ? 0.86 : 1,
          minWidth: 0,
          flexDirection: horizontal ? "row" : "column",
          alignItems: horizontal ? "center" : undefined,
          minHeight: horizontal ? 156 : undefined,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        })}
      >
        <View
          style={{
            aspectRatio: 1,
            width: horizontal ? 90 : undefined,
            marginLeft: horizontal ? 10 : 0,
            borderRadius: horizontal ? 23 : 0,
            backgroundColor: PRODUCT_TILE_CANVAS,
            overflow: "hidden",
          }}
        >
          {product.images[0] ? (
            <CakeArtwork
              source={product.images[0].src}
              compact={compact}
              recyclingKey={`${product.id}:${product.images[0].src}`}
            />
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name="image-outline"
                size={32}
                color={tokens.color.muted}
              />
            </View>
          )}
        </View>
        <View
          style={{
            backgroundColor: "transparent",
            paddingHorizontal: compact ? 12 : 16,
            paddingTop: compact ? 14 : 18,
            paddingBottom: compact ? 62 : 14,
            paddingRight: horizontal ? 12 : compact ? 12 : 16,
            paddingLeft: horizontal ? 12 : compact ? 12 : 16,
            flex: horizontal ? 1 : undefined,
            minWidth: 0,
            gap: 8,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              color: product.on_sale ? colors.brandStrong : colors.muted,
              fontSize: compact ? 10 : 9,
              lineHeight: 14,
              fontWeight: "800",
              letterSpacing: 0.3,
              textTransform: "uppercase",
            }}
          >
            {partyPackage
              ? "Party experience"
              : product.on_sale
                ? "Special price"
                : category}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              color: colors.ink,
              fontWeight: "700",
              minHeight: horizontal ? 40 : 44,
              fontSize: horizontal ? 14 : 15,
              lineHeight: horizontal ? 20 : 22,
              letterSpacing: -0.15,
            }}
          >
            {plainText(product.name)}
          </Text>
          {horizontal && product.review_count > 0 ? (
            <Text style={{ fontSize: 10, color: colors.muted }}>
              ★ {product.average_rating} · {product.review_count} reviews
            </Text>
          ) : null}
          <Text
            style={{
              color: colors.ink,
              fontWeight: "800",
              fontSize: compact ? 16 : 16,
              lineHeight: 22,
              minHeight: 18,
              paddingRight: compact ? 0 : 42,
              marginTop: 3,
              minWidth: 0,
            }}
          >
            {price === null ? (
              "Ask Cake City"
            ) : (
              <>
                {(product.type === "variable" ||
                  product.variations.length > 0) && (
                  <Text style={{ color: colors.cocoa, fontWeight: "400" }}>
                    From{" "}
                  </Text>
                )}
                {money(price)}
              </>
            )}
          </Text>
          {product.order_mode === "made_to_order" ||
          !product.is_in_stock ||
          !product.is_purchasable ||
          price === null ||
          quickAddAllowed ? (
            <Text
              style={{
                fontSize: compact ? 11 : 9,
                lineHeight: 15,
                color: colors.muted,
                paddingRight: compact ? 0 : 44,
              }}
            >
              {!product.is_in_stock
                ? product.order_mode === "made_to_order"
                  ? "Ordering unavailable"
                  : "Out of stock"
                : !product.is_purchasable || price === null
                  ? "View details"
                  : product.order_mode === "made_to_order"
                    ? "Made to order"
                    : "Ready to add"}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {!horizontal ? (
        <View
          style={{
            position: "absolute",
            top: 8,
            right: 8,
          }}
        >
          <FavouriteButton
            product={product}
            small={compact}
            diameter={undefined}
          />
        </View>
      ) : null}
      <Pressable
        accessibilityLabel={`${onReorder ? (reordering ? "Adding previous selection:" : "Reorder:") : !product.is_in_stock ? (product.order_mode === "made_to_order" ? "Ordering unavailable:" : "Out of stock:") : quickAddAllowed ? "Quick add to bag:" : "Choose options for:"} ${plainText(product.name)}`}
        accessibilityRole="button"
        accessibilityState={{
          disabled: !product.is_in_stock || reorderDisabled,
          busy: reordering,
        }}
        aria-disabled={!product.is_in_stock || reorderDisabled}
        disabled={!product.is_in_stock || reorderDisabled}
        onPress={
          onReorder ?? (quickAddAllowed ? quickAdd : () => openProduct(true))
        }
        style={({ pressed }) => [
          tileStyles.quickAdd,
          compact && {
            left: 9,
            right: 9,
            bottom: 10,
            width: "auto",
            height: 44,
            borderRadius: 22,
            flexDirection: "row",
            gap: 5,
          },
          !product.is_in_stock && { backgroundColor: colors.mutedSoft },
          pressed && tileStyles.quickAddPressed,
        ]}
      >
        {!(compact && width && width < 145) ? (
          <Ionicons
            name={
              onReorder ? "repeat" : quickAddAllowed ? "add" : "options-outline"
            }
            size={20}
            color="#FFFFFF"
          />
        ) : null}
        {compact ? (
          <Text
            style={{
              color: "#FFFFFF",
              fontSize: 11,
              fontWeight: "700",
              flexShrink: 1,
              textAlign: "center",
            }}
          >
            {!product.is_in_stock
              ? product.order_mode === "made_to_order"
                ? "Unavailable"
                : "Sold out"
              : onReorder
                ? reordering
                  ? "Adding…"
                  : "Reorder"
                : partyPackage
                  ? "View package"
                  : quickAddAllowed
                    ? "Add to bag"
                    : "Choose options"}
          </Text>
        ) : null}
      </Pressable>
    </GlassSurface>
  );
});
const productTileStyles = StyleSheet.create({
  quickAdd: {
    position: "absolute",
    right: 12,
    bottom: 11,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: tokens.color.brandStrong,
  },
  quickAddPressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
});
const ToastContext = createContext<(message: string) => void>(() => undefined);
export function ToastProvider({ children }: PropsWithChildren) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <ToastContext.Provider
      value={(message) => {
        if (timer.current) clearTimeout(timer.current);
        setMessage(message);
        AccessibilityInfo.announceForAccessibility(message);
        timer.current = setTimeout(
          () => setMessage(""),
          /^(?:cake and selected extras )?added to (?:your )?bag[.!]?$/i.test(
            message.trim(),
          )
            ? 1650
            : 4000,
        );
      }}
    >
      {children}
      {message ? <ToastMessage message={message} /> : null}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
export class AppErrorBoundary extends Component<
  PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the customer-facing fallback calm, while preserving the actual
    // stack in Logcat/Sentry-compatible console capture. Never send product,
    // account, address, or payment data from this boundary.
    console.error(
      "[Cake City] Screen render failed",
      error,
      info.componentStack,
    );
  }
  render() {
    return this.state.failed ? (
      <SafeAreaView
        style={[ui.page, { justifyContent: "center", padding: 24 }]}
      >
        <Feedback
          error={
            new Error(
              "Cake City could not display this screen. Try opening it again.",
            )
          }
          onRetry={() => this.setState({ failed: false })}
        />
      </SafeAreaView>
    ) : (
      this.props.children
    );
  }
}
export function Reveal({ children }: PropsWithChildren) {
  // Native Liquid Glass loses its effect when any ancestor reaches opacity 0.
  const offset = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!reduced && active) {
        offset.setValue(8);
        Animated.timing(offset, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }
    });
    return () => {
      active = false;
      offset.stopAnimation();
    };
  }, [offset]);
  return (
    <Animated.View style={{ transform: [{ translateY: offset }], gap: 22 }}>
      {children}
    </Animated.View>
  );
}
