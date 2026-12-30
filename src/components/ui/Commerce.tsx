import { checkScrollPerformance } from "@/design/device-tier";
import { recordPerformanceMetric } from "@/observability/commerce-events";
import { TypingScrollView } from "./TypingScrollView";
import { PinkSimbaPortrait } from "@/features/account/PinkSimba";
import { useConnectivityState } from "@/platform/connectivity";
import { BakeryArt } from "./BakeryArt";
import { rememberTile } from "@/features/commerce/product-motion";
import { ToastMessage } from "./ToastMessage";
import { MessageSurface } from "./MessageSurface";
import { LoadingBar } from "./LoadingBar";
import { CakeCartIcon } from "./CakeCartIcon";
import { CakeOptionsIcon } from "./CakeOptionsIcon";
import { BrandLogo } from "@/components/BrandLogo";
import { ProfileAvatarButton } from "@/components/ProfileAvatar";
import { NeonDiyShortcut } from "@/components/storefront/NeonDiyShortcut";
import {
  catalogueKind,
  isPinkSimbaPackage,
  catalogueSelectionSize,
} from "@/features/commerce/catalogue-kind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";
import { isShoppingRoute } from "@/auth/staff-routing";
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
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 14,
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
  const bag = name === "cart-outline";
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
        bag && {
          borderRadius: 22,
          borderWidth: 0,
          backgroundColor: pressed ? colors.brandLight : "transparent",
        },
        { opacity: pressed ? 0.65 : 1 },
      ]}
    >
      {bag ? (
        <CakeCartIcon />
      ) : (
        <Ionicons
          name={
            back
              ? Platform.OS === "ios"
                ? "chevron-back"
                : "arrow-back"
              : name
          }
          size={back ? 21 : 22}
          color={colors.ink}
        />
      )}
      {badge ? (
        <Animated.View
          style={{
            position: "absolute",
            right: bag ? (badge > 9 ? -2 : 0) : -2,
            top: bag ? 0 : -2,
            minWidth: 17,
            minHeight: 17,
            borderRadius: 11,
            borderWidth: 1.5,
            borderColor: colors.surface,
            backgroundColor: colors.action,
            paddingHorizontal: 3,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ scale: badgeScale }],
          }}
        >
          <Text
            maxFontSizeMultiplier={1.25}
            style={{
              color: colors.onAction,
              fontSize: 10,
              lineHeight: 14,
              fontWeight: "800",
            }}
          >
            {badge > 99 ? "99+" : badge}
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
      name="cart-outline"
      label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`}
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
  const path = usePathname();
  return customer?.role === "customer" ||
    (customer?.role === "admin" && isShoppingRoute(path)) ? (
    <BagButton />
  ) : null;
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
  const { width } = useWindowDimensions();
  const compact = width < 390;
  const narrow = width < 368;
  // Leave room for three 44pt actions on each side of the centred shortcut.
  const inset = Math.min(
    18,
    Math.max(6, (width - 3 * 88 - (narrow ? 44 : 60)) / 2),
  );
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        browseHeader.shell,
        {
          backgroundColor: isDark ? colors.surface : colors.background,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View
        style={[
          browseHeader.topRow,
          { marginHorizontal: inset - 16, gap: compact ? 0 : 4 },
        ]}
      >
        <View style={browseHeader.brand}>{brand}</View>
        <NeonDiyShortcut compact={narrow} />
        <View style={[browseHeader.actions, compact && { gap: 0 }]}>
          {right}
          <BagButton />
          {right ? <ProfileAvatarButton size={32} /> : null}
        </View>
      </View>
      {children ? (
        <View style={browseHeader.search}>
          <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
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
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    shadowColor: "#182139",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.055,
    shadowRadius: 6,
    elevation: 2,
    zIndex: 2,
  },
  topRow: {
    minHeight: Platform.OS === "android" ? 48 : 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  brand: { flex: 1, minWidth: 0 },
  actions: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexShrink: 1,
    gap: 4,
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
  fixedContent,
  scroll = true,
  contentStyle,
  scrollRef,
  backgroundColor,
  backdrop,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  back?: boolean;
  right?: ReactNode;
  header?: ReactNode;
  fixedContent?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  backdrop?: ReactNode;
  scrollRef?: import("react").Ref<import("react-native").ScrollViewInstance>;
}) {
  const insets = useSafeAreaInsets();
  const themed = useThemedStyles(ui);
  const { colors, isDark } = useTheme();
  // Small phones keep whole words in the title instead of breaking mid-word.
  const { width, height, fontScale } = useWindowDimensions();
  const narrow = width < 400 || height <= 700;
  const inlineTitle =
    Platform.OS === "android" &&
    !!title &&
    !right &&
    fontScale <= 1.2 &&
    title.length <= (width < 360 ? 12 : 18);
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[themed.page, backgroundColor ? { backgroundColor } : undefined]}
    >
      {backdrop}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {header ?? (
          <View
            style={[
              browseHeaderStyles.shell,
              {
                gap: 3,
                borderBottomColor: colors.border,
                backgroundColor:
                  backgroundColor ??
                  (isDark ? colors.surface : colors.background),
                maxWidth: 900,
              },
            ]}
          >
            <View style={browseHeaderStyles.topRow}>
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
                {inlineTitle ? (
                  <Text
                    accessibilityRole="header"
                    style={{
                      flex: 1,
                      color: colors.ink,
                      fontWeight: "600",
                      fontSize: narrow ? 17 : 19,
                      lineHeight: narrow ? 22 : 24,
                    }}
                  >
                    {title}
                  </Text>
                ) : (
                  <BrandLogo header width={back && narrow ? 52 : 76} />
                )}
              </View>
              <NeonDiyShortcut compact={narrow} />
              <View
                style={[
                  browseHeaderStyles.actions,
                  { flexWrap: "wrap" },
                  inlineTitle && { flex: 0, flexShrink: 0 },
                ]}
              >
                {right === undefined ? null : right}
                <CustomerBagButton />
              </View>
            </View>
            {(!inlineTitle && title) || subtitle ? (
              <View style={{ gap: 4 }}>
                {!inlineTitle && title ? (
                  <Text
                    accessibilityRole="header"
                    style={[
                      themed.title,
                      {
                        fontSize: narrow ? 20 : 22,
                        lineHeight: narrow ? 25 : 28,
                        letterSpacing: -0.45,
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
        {fixedContent}
        {scroll ? (
          <TypingScrollView
            onScrollBeginDrag={checkScrollPerformance}
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={[
              ui.content,
              {
                paddingBottom:
                  insets.bottom + (Platform.OS === "ios" ? 80 : 88),
              },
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
  icon,
}: {
  message: string;
  error?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
}) {
  const { colors } = useTheme();
  return (
    <MessageSurface
      accessibilityRole={error ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={{
        padding: 14,
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
        borderRadius: Platform.OS === "ios" ? 24 : 12,
      }}
    >
      <Ionicons
        name={
          icon ??
          (error ? "alert-circle-outline" : "information-circle-outline")
        }
        size={20}
        color={error ? colors.error : colors.accentStrong}
      />
      <Text style={[ui.body, { flex: 1, color: colors.ink }]}>{message}</Text>
    </MessageSurface>
  );
}
export function Feedback({
  loading,
  error,
  empty,
  art = "search",
  onRetry,
}: {
  loading?: boolean;
  error?: unknown;
  empty?: string;
  art?: React.ComponentProps<typeof BakeryArt>["kind"];
  onRetry?: () => void;
}) {
  const ui = useThemedStyles(baseUi);
  const offline = useConnectivityState() === "offline";
  if (loading) return <LoadingBar label="Loading Cake City" />;
  if (error)
    return (
      <GlassSurface style={ui.panel}>
        {offline ? (
          <PinkSimbaPortrait variant="offline" size={76} />
        ) : (
          <BakeryArt kind="service" size={74} />
        )}
        <Text style={ui.heading}>
          {offline ? "You’re offline" : "Unable to load"}
        </Text>
        <Text style={ui.body}>
          {offline
            ? "Check your Wi-Fi or mobile data, then try again."
            : error instanceof Error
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
      <GlassSurface
        style={[ui.panel, { alignItems: "center", paddingVertical: 20 }]}
      >
        <BakeryArt kind={art} size={90} />
        <Text style={[ui.heading, { textAlign: "center" }]}>{empty}</Text>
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
  const selected = usePreferences((state) =>
    selectSavedSlugs(state).includes(product.slug),
  );
  const toggle = usePreferences((state) => state.toggleSavedProduct);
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
            ? "Removed from saved cakes."
            : customer
              ? "Saved."
              : "Sign in to save cakes.",
        );
      }}
      style={{
        width: diameter ?? (small ? 32 : 35),
        height: diameter ?? (small ? 32 : 35),
        borderRadius: 30,
        backgroundColor: colors.surface,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View style={{ transform: [{ scale: heartScale }] }}>
        <Ionicons
          name={selected ? "heart" : "heart-outline"}
          size={small ? 19 : 20}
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
  searchResult = false,
  onReorder,
  reordering = false,
  reorderDisabled = false,
}: {
  product: StoreProduct;
  width?: number;
  onPress?: () => void;
  compact?: boolean;
  layout?: "card" | "row" | "shop" | "recent";
  searchResult?: boolean;
  onReorder?: () => void;
  reordering?: boolean;
  reorderDisabled?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const tileStyles = useThemedStyles(productTileStyles);
  const horizontal = layout === "row";
  const recent = layout === "recent";
  const rail = compact && layout === "card";
  const artworkRef = useRef<React.ComponentRef<typeof View>>(null);
  const shop = layout === "shop";
  const tight = compact && !!width && width < 146;
  const narrowPrice = compact && !!width && width < 120;
  const price = productPrice(product);
  const addToBag = useBag((state) => state.addBundle);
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
  const kind = catalogueKind(product);
  // Gallery fallbacks belong to this product only. Never borrow a different cake.
  const fillPhoto = kind !== "accessory" && kind !== "cookie";
  const photos = product.images;
  const [failedPhoto, setFailedPhoto] = useState<{
    photos: typeof photos;
    index: number;
  } | null>(null);
  const index = failedPhoto?.photos === photos ? failedPhoto.index : 0;
  const photo = photos[Math.min(index, photos.length - 1)]?.src;
  if (!searchResult && !photo) return null;
  const artwork = photo ? (
    <CakeArtwork
      source={photo}
      compact={!recent && compact}
      fillFrame={fillPhoto}
      recyclingKey={product.id + ":" + photo}
      onError={() =>
        setFailedPhoto({ photos, index: Math.min(photos.length, index + 1) })
      }
      onLoad={() => {
        if (index >= photos.length)
          setFailedPhoto({ photos, index: photos.length - 1 });
      }}
    />
  ) : (
    <View
      accessibilityLabel="Photo coming soon"
      style={{
        flex: 1,
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        backgroundColor: colors.brandLight,
      }}
    >
      <Ionicons name="image-outline" size={26} color={colors.brandStrong} />
      <Text
        style={{
          color: colors.brandStrong,
          fontSize: 11,
          fontWeight: "600",
        }}
      >
        Photo coming soon
      </Text>
    </View>
  );
  const measureArtwork = () => {
    artworkRef.current?.measureInWindow((x, y, w) =>
      rememberTile(product.id, x, y, w),
    );
  };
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
    const added = addToBag([
      {
        key: "",
        product_id: product.id,
        slug: product.slug,
        name: plainText(product.name),
        image: photo ?? null,
        price,
        quantity: 1,
        selection: {
          size: quickAddSize,
          message: "",
          add_ons: [],
        },
      },
    ]);
    if (!added) {
      toast("Your bag is full. Review it before adding more.");
      return;
    }
    trackCommerceEvent("quick_add", { product_id: product.id });
    void performHaptic("addToCart");
    toast("Added to your bag.");
  };
  // Recently viewed is an image rail. The action is a sibling of the detail
  // link so pressing + cannot also trigger navigation on web or native.
  if (recent) {
    const name = plainText(product.name);
    const available = product.is_in_stock && product.is_purchasable;
    const disabled = !available || reorderDisabled;
    const action = onReorder
      ? "Reorder"
      : quickAddAllowed
        ? "Add to bag"
        : "Choose options for";
    const from = product.type === "variable" || product.variations.length > 0;
    const priceLabel = !available
      ? "Unavailable"
      : price === null
        ? "View details"
        : (from ? "From " : "") + money(price);
    return (
      <View style={{ width, flexShrink: 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name + ", " + priceLabel}
          onPressIn={measureArtwork}
          onPress={() => openProduct()}
          style={({ pressed }) => ({ opacity: pressed ? 0.81 : 1 })}
        >
          <View
            ref={artworkRef}
            collapsable={false}
            style={{
              width: "100%",
              aspectRatio: 1,
              borderRadius: 15,
              overflow: "hidden",
              backgroundColor: colors.surfaceRaised,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {artwork}
          </View>
          <Text
            numberOfLines={2}
            style={{
              fontSize: 13,
              lineHeight: 17,
              fontWeight: "600",
              marginTop: 7,
              color: colors.ink,
            }}
          >
            {name}
          </Text>
          <Text
            style={{
              fontSize: 12,
              lineHeight: 17,
              marginTop: 2,
              color: colors.muted,
              fontVariant: ["tabular-nums"],
            }}
          >
            {priceLabel}
          </Text>
        </Pressable>
        {available ? (
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              aspectRatio: 1,
              alignItems: "flex-end",
              justifyContent: "flex-end",
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                (reordering ? "Adding previous selection" : action) + " " + name
              }
              accessibilityState={{ busy: reordering, disabled }}
              disabled={disabled}
              onPress={
                onReorder ??
                (quickAddAllowed ? quickAdd : () => openProduct(true))
              }
              style={({ pressed }) => ({
                width: 48,
                height: 48,
                alignItems: "center",
                justifyContent: "center",
                transform: [{ scale: pressed ? 0.93 : 1 }],
              })}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: "#000000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.21,
                  shadowRadius: 4,
                  elevation: 4,
                }}
              >
                <Ionicons
                  name={
                    reordering
                      ? "ellipsis-horizontal"
                      : onReorder
                        ? "repeat"
                        : "add"
                  }
                  color={disabled ? "#767676" : "#19151A"}
                  size={onReorder ? 21 : 24}
                />
              </View>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <GlassSurface
      style={{
        width,
        flex: horizontal || width ? undefined : 1,
        minWidth: 0,
        overflow: "hidden",
        borderWidth: compact ? StyleSheet.hairlineWidth : 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        borderRadius: tight ? 14 : compact ? 16 : 20,
        ...(!shop && tokens.shadow.subtle),
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          plainText(product.name) + (price !== null ? ", " + money(price) : "")
        }
        onPressIn={measureArtwork}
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
          ref={artworkRef}
          collapsable={false}
          style={{
            aspectRatio: compact && fillPhoto ? 1.16 : 1,
            width: horizontal ? 90 : undefined,
            marginLeft: horizontal ? 10 : 0,
            borderRadius: horizontal ? 23 : 0,
            backgroundColor: PRODUCT_TILE_CANVAS,
            overflow: "hidden",
          }}
        >
          {artwork}
        </View>
        <View
          style={{
            backgroundColor: "transparent",
            paddingHorizontal: tight ? 7 : compact ? 10 : 12,
            paddingTop: compact ? 6 : 12,
            paddingBottom: compact ? 53 : 14,
            flex: horizontal ? 1 : undefined,
            minWidth: 0,
            gap: compact ? 2 : 6,
          }}
        >
          {((!shop && !rail) || product.on_sale || partyPackage) && (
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
          )}
          <Text
            numberOfLines={2}
            style={{
              color: colors.ink,
              fontWeight: "700",
              minHeight: tight ? 30 : compact ? 34 : 38,
              fontSize: tight ? 12 : 14,
              lineHeight: tight ? 15 : compact ? 17 : 19,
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
              color: compact ? colors.brandStrong : colors.ink,
              fontWeight: "800",
              fontSize: narrowPrice ? 12 : tight ? 13 : compact ? 14 : 16,
              ...(narrowPrice && { letterSpacing: -0.2 }),
              lineHeight: compact ? 18 : 22,
              minHeight: 18,
              paddingRight: compact ? 0 : 42,
              marginTop: shop || rail ? 0 : 3,
              minWidth: 0,
            }}
          >
            {price === null ? (
              "Ask Cake City"
            ) : (
              <>
                {(product.type === "variable" ||
                  product.variations.length > 0) && (
                  <Text
                    style={{
                      color: colors.cocoa,
                      fontWeight: "400",
                      ...(compact && { fontSize: 11 }),
                    }}
                  >
                    From{" "}
                  </Text>
                )}
                {money(price)}
              </>
            )}
          </Text>
          {!product.is_in_stock ||
          !product.is_purchasable ||
          price === null ||
          (quickAddAllowed &&
            !shop &&
            !rail &&
            product.order_mode !== "made_to_order") ? (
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
                  : "Ready to add"}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {!horizontal ? (
        <View
          style={{
            position: "absolute",
            top: tight ? 5 : 7,
            right: tight ? 5 : 7,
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
            bottom: 6,
            width: "auto",
            height: 44,
            borderRadius: 22,
            flexDirection: "row",
            gap: tight ? 3 : 5,
          },
          (shop || rail) && {
            left: tight ? 6 : 9,
            right: tight ? 6 : 9,
            borderRadius: 11,
            ...(product.is_in_stock &&
              !quickAddAllowed && { backgroundColor: colors.brandLight }),
          },
          !product.is_in_stock && { backgroundColor: colors.mutedSoft },
          pressed && tileStyles.quickAddPressed,
        ]}
      >
        {product.is_in_stock &&
        !onReorder &&
        !quickAddAllowed &&
        !partyPackage ? (
          <CakeOptionsIcon images={product.images} size={tight ? 22 : 26} />
        ) : shop || !(compact && width && width < 145) ? (
          <Ionicons
            name={
              onReorder ? "repeat" : quickAddAllowed ? "add" : "chevron-forward"
            }
            size={tight ? 17 : 20}
            color={
              (shop || rail) && product.is_in_stock && !quickAddAllowed
                ? colors.brandStrong
                : "#FFFFFF"
            }
          />
        ) : null}
        {compact ? (
          <Text
            style={{
              color:
                (shop || rail) && product.is_in_stock && !quickAddAllowed
                  ? colors.brandStrong
                  : "#FFFFFF",
              fontSize: tight ? 11 : 12,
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
                    : tight
                      ? "Options"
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
    recordPerformanceMetric("screen_render_failure", 1, {});
    // Exception messages can contain customer input and payment URLs.
    if (__DEV__)
      console.error(
        "[Cake City] Screen render failed",
        error.name,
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
