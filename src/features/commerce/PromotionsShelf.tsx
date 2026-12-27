import { GiftArrival } from "../account/GiftArrival";
import { performHaptic } from "@/design/haptics";
import { LinearGradient } from "expo-linear-gradient";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { SimbaBadge } from "@/features/account/PinkSimba";
import { DismissButton, dismissTarget } from "@/components/ui/DismissButton";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenActive } from "@/design/useScreenActive";
import { tokens } from "@/theme/tokens";
import { WalletCouponTicket } from "./PromotionPreview";
import { useEffect, useRef, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
  withTiming,
} from "react-native-reanimated";
import { useReducedMotion } from "@/design/useReducedMotion";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { z } from "zod";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Text } from "@/components/ui/Typography";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast, Feedback } from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";
import {
  clearGiftPreview,
  rememberOpenedGift,
  saveCouponCode,
  selectCouponCode,
  setHiddenHomeRewards,
  useCouponWallet,
} from "./coupon-wallet";

function RewardsCapsule({
  collapsed,
  count,
  selected,
}: {
  collapsed?: SharedValue<boolean>;
  count: number;
  selected: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();

  const reduced = useReducedMotion();
  const countWidth = count < 10 ? 16 : count > 99 ? 27 : 21;
  const labelWidth = Math.max(
    0,
    Math.min(
      Math.ceil(62 * Math.min(fontScale, 1.35)),
      Math.floor(width * 0.75) - dismissTarget - 44 - countWidth,
    ),
  );
  // Keep the trailing count fixed while the capsule collapses.
  const progress = useDerivedValue(() => {
    const compact = collapsed?.value;
    const target = compact ? 0 : 1;
    return reduced
      ? target
      : withTiming(target, {
          duration: compact ? 210 : 255,
          easing: Easing.bezier(0.22, 0.78, 0.24, 1),
        });
  });
  const frame = useAnimatedStyle(() => ({
    width: 43 + countWidth + (labelWidth + 1) * progress.value,
  }));
  const label = useAnimatedStyle(() => ({
    opacity: Math.max(0, (progress.value - 0.68) / 0.32),
    width: labelWidth * progress.value,
  }));
  return (
    <Animated.View
      style={[{ height: 38, justifyContent: "center" }, frame]}
      pointerEvents="none"
    >
      <View
        style={{
          marginLeft: 6,
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: "#FFF3DF",
          alignItems: "center",
          justifyContent: "center",
          borderColor: "#FFFFFFCE",
          borderWidth: 1,
        }}
      >
        <SimbaBadge kind="rewards" size={28} />
      </View>
      <Animated.View
        style={[{ position: "absolute", left: 40, overflow: "hidden" }, label]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.35}
          style={{
            color: "#FFFFFF",
            width: labelWidth,
            fontWeight: "700",
            fontSize: 12,
            textAlign: "center",
          }}
        >
          Rewards
        </Text>
      </Animated.View>
      <LinearGradient
        testID="home-reward-count"
        colors={selected ? ["#F0FFFA", "#A2F2D5"] : ["#FFFFFF", "#FFE3F1"]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{
          position: "absolute",
          right: 0,
          top: 11,
          width: countWidth,
          height: 16,
          borderRadius: 8,
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.1}
          style={{
            width: countWidth - 2,
            fontSize: count > 99 ? 9 : 10.5,
            lineHeight: 13,
            fontWeight: "800",
            color: selected ? "#005642" : "#94004A",
            textAlign: "center",
            includeFontPadding: false,
            fontVariant: ["tabular-nums"],
          }}
        >
          {count > 99 ? "99+" : count}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}

const offer = z.object({
  code: z.string().min(1).max(100),
  personal: z.boolean().optional(),
  gift_style: z.string().max(24).optional().catch(undefined),
  gift_sender: z.string().max(80).optional().catch(undefined),
  gift_message: z.string().max(160).optional().catch(undefined),
  title: z.string().optional().catch(undefined),
  description: z.string().optional().catch(undefined),
  banner_url: z.string().optional().catch(undefined),
  amount_minor: z.number(),
  minimum_minor: z.number(),
  discount_type: z.string().optional(),
  percentage_bps: z.number().optional(),
  scope: z.string().optional(),
  maximum_minor: z.number().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  first_order_only: z.boolean().optional(),
});
// A malformed promotion must not take down the rest of a member's wallet.
function parseOffers(rows: unknown) {
  return z
    .array(z.unknown())
    .parse(rows)
    .flatMap((row) => {
      const result = offer.safeParse(row);
      return result.success ? [result.data] : [];
    });
}

export function PromotionsShelf({
  floating = false,
  collapsed,
}: {
  floating?: boolean;
  collapsed?: SharedValue<boolean>;
}) {
  const { customer } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const wallet = useCouponWallet(customer?.id);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const destination = useRef<
    "/sign-in" | "/loyalty" | "/loyalty?gifts=open" | null
  >(null);
  const closeWallet = (next: typeof destination.current = null) => {
    destination.current ??= next;
    setOpen(false);
  };
  const [personalOnly, setPersonalOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useScreenActive();
  const query = useQuery({
    queryKey: ["discoverable-promotions", customer?.id, wallet.codes],
    enabled: active && wallet.ready && (!floating || !!customer),
    staleTime: 0,
    refetchOnReconnect: true,
    refetchInterval: active ? 60000 : false,
    queryFn: async ({ signal }) => {
      if (!customer)
        return z
          .array(offer)
          .parse(await api.get("/v1/promotions", { signal }));
      const result = await api.post<{ coupons: unknown[] }>(
        "/v1/account/coupons/available",
        { saved_codes: wallet.codes, subtotal_minor: 0 },
        { auth: true, signal },
      );
      return parseOffers(result.coupons);
    },
  });
  const [expiryTick, refreshExpiry] = useState(0);
  const now = Date.now();
  const available = (query.data || []).filter(
    (o) => !o.expires_at || Date.parse(o.expires_at) > now,
  );
  const expires = Math.min(
    ...available.map((o) =>
      o.expires_at ? Date.parse(o.expires_at) : Infinity,
    ),
  );
  useEffect(() => {
    if (!active || !Number.isFinite(expires)) return;
    const timer = setTimeout(
      () => refreshExpiry((n) => n + 1),
      Math.max(1, Math.min(2147483647, expires - Date.now() + 1)),
    );
    return () => clearTimeout(timer);
  }, [active, expires, expiryTick]);
  // Older servers omit ownership. Only recognise issued reward families
  // there, so an unsaved marketing offer never lights up Home by itself.
  const rewards = available.filter(
    ({ code, personal }) =>
      wallet.codes.includes(code.toLowerCase()) ||
      (personal ?? /^(welcome|ccclub|stamp|birthdaycake|gift)-/i.test(code)),
  );
  const hidden =
    rewards.length > 0 &&
    rewards.every((o) => wallet.hiddenOnHome?.includes(o.code));
  const offers = floating ? rewards : available;
  const personalOffers = offers.filter((item) => item.personal === true);
  const personalFilter =
    !floating &&
    personalOffers.length > 0 &&
    personalOffers.length < offers.length;
  const visibleOffers =
    personalFilter && personalOnly ? personalOffers : offers;
  const hasGift = offers.some((o) => o.code.startsWith("gift-"));
  const selected = offers.find((o) => o.code === wallet.selected);
  const changeVisibility = async (hide: boolean) => {
    try {
      await setHiddenHomeRewards(
        wallet.scope,
        hide ? rewards.map((o) => o.code) : [],
      );
      toast(
        hide
          ? "Hidden from Home. Your rewards are in Club."
          : "Rewards will appear on Home.",
      );
    } catch {
      toast("Couldn’t save this setting. Please try again.");
    }
  };
  const choose = async (item: z.infer<typeof offer>) => {
    if (!customer) {
      closeWallet("/sign-in");
      return;
    }
    setBusy(true);
    try {
      if (wallet.selected === item.code)
        await selectCouponCode(wallet.scope, null);
      else await saveCouponCode(wallet.scope, item.code, true);
      void performHaptic("selection");
      toast(
        wallet.selected === item.code ? "Coupon removed." : "Coupon selected.",
      );
    } catch {
      toast("Your offer could not be saved. Please retry.");
    } finally {
      setBusy(false);
    }
  };
  if (floating && (!customer || !wallet.ready)) return null;
  // Keep an open sheet mounted through refetches and its closing animation.
  // Keep recent account-scoped data through a failed background refresh.
  // Never reuse it after an auth failure or after a reward expires.
  const status = (query.error as { status?: number } | null)?.status;
  const recent =
    query.isRefetchError &&
    status !== 401 &&
    status !== 403 &&
    now - query.dataUpdatedAt < 5 * 60_000;
  const showEntry =
    !query.isPending &&
    (!query.isError || recent) &&
    offers.length > 0 &&
    (!floating || !hidden);
  if (floating && !open && wallet.preview) {
    const dismiss = () => clearGiftPreview(wallet.scope);
    return (
      <GiftArrival
        key={"preview:" + wallet.scope}
        preview
        active={active}
        gift={wallet.preview}
        count={1}
        onHide={dismiss}
        onRead={dismiss}
      />
    );
  }
  if (!open && !showEntry) return null;
  if (floating && !open && showEntry) {
    const pending = offers.filter(
      (item) =>
        item.personal === true &&
        item.code.startsWith("gift-") &&
        Number.isSafeInteger(item.amount_minor) &&
        item.amount_minor > 0 &&
        !wallet.openedGifts?.includes(item.code) &&
        !wallet.hiddenOnHome?.includes(item.code),
    );
    const gift = pending[0];
    if (gift)
      return (
        <GiftArrival
          key={wallet.scope + ":" + gift.code}
          gift={gift}
          count={pending.length}
          active={active}
          onHide={() => void changeVisibility(true)}
          onRead={() => {
            void rememberOpenedGift(wallet.scope, gift.code).catch(() =>
              toast(
                "Your gift is in Club. Please try dismissing the reminder again.",
              ),
            );
          }}
        />
      );
  }
  return (
    <>
      {showEntry && (
        <View
          pointerEvents="box-none"
          testID={floating ? "floating-rewards" : "club-rewards-entry"}
          style={
            floating
              ? {
                  position: "absolute",
                  right: 10,
                  bottom: Math.max(102, insets.bottom + 84),
                  zIndex: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  maxWidth: "75%",
                }
              : undefined
          }
        >
          {floating && (
            <LinearGradient
              pointerEvents="none"
              colors={["#D41076", "#B40060", "#880342"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.92, y: 1 }}
              style={{
                ...tokens.shadow.subtle,
                position: "absolute",
                left: 2,
                right: 3,
                top: (dismissTarget - 38) / 2,
                height: 38,
                borderRadius: 19,
                borderWidth: 1,
                borderColor: "#FFFFFF75",
                borderTopColor: "#FFFFFFB8",
                backgroundColor: "#B40060",
                shadowColor: "#640432",
                shadowOpacity: 0.2,
                shadowRadius: 6,
                elevation: 0,
              }}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Your rewards, ${offers.length} available ${offers.length === 1 ? "offer" : "offers"}${selected ? ", one selected for checkout" : ""}`}
            onPress={() => setOpen(true)}
            style={({ pressed }) =>
              floating
                ? {
                    height: dismissTarget,
                    justifyContent: "center",
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  }
                : {
                    flexDirection: "row",
                    alignItems: "center",
                    ...tokens.shadow.subtle,
                    shadowOffset: { width: 0, height: pressed ? 1 : 5 },
                    shadowRadius: 9,
                    elevation: pressed ? 1 : 4,
                    transform: [{ translateY: pressed ? 2 : 0 }],
                    borderBottomWidth: 2,
                    gap: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 15,
                    backgroundColor: pressed
                      ? colors.surfaceRaised
                      : colors.surface,
                    borderWidth: 1,
                    borderColor: pressed ? colors.brandStrong : colors.border,
                  }
            }
          >
            {floating ? (
              <RewardsCapsule
                collapsed={collapsed}
                count={offers.length}
                selected={!!selected}
              />
            ) : (
              <>
                <View style={{ width: 44, alignItems: "center" }}>
                  <View style={{ transform: [{ scale: 0.88 }] }}>
                    <ClubArtwork motif="coupon" />
                  </View>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    {hasGift ? "Coupons & gift cards" : "My coupons"}
                  </Text>
                  <Text
                    style={{
                      color: selected ? colors.success : colors.muted,
                      fontSize: 12,
                      lineHeight: 16,
                    }}
                  >
                    {selected
                      ? "Selected for checkout"
                      : "Available at checkout"}
                  </Text>
                </View>
                <View
                  style={{
                    minWidth: 30,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 16,
                    alignItems: "center",
                    backgroundColor: colors.brandLight,
                  }}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      fontSize: 14,
                      color: colors.brandStrong,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {offers.length}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  color={colors.muted}
                  size={17}
                />
              </>
            )}
          </Pressable>
          {floating && (
            <DismissButton
              onAccent
              label="Hide rewards from Home"
              hint="Your coupons stay in Club. New rewards will appear on Home."
              onPress={() => void changeVisibility(true)}
            />
          )}
        </View>
      )}
      {!floating && hidden && !open && (
        <Button
          label="Show rewards on Home"
          variant="outline"
          size="sm"
          onPress={() => void changeVisibility(false)}
        />
      )}
      <BottomSheet
        visible={open}
        slideFromBottom
        title={hasGift ? "Coupons & gift cards" : "Coupon wallet"}
        onClose={() => closeWallet()}
        onClosed={() => {
          const next = destination.current;
          destination.current = null;
          if (next) router.push(next);
        }}
      >
        <View style={{ gap: 8 }}>
          {personalFilter ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([false, true] as const).map((personal) => (
                <Pressable
                  key={String(personal)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: personal === personalOnly }}
                  onPress={() => setPersonalOnly(personal)}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    backgroundColor:
                      personal === personalOnly
                        ? colors.brandLight
                        : colors.surfaceRaised,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 18,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color:
                        personal === personalOnly
                          ? colors.brandStrong
                          : colors.ink,
                    }}
                  >
                    {personal
                      ? "Just for you · " + personalOffers.length
                      : "All rewards"}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {!floating && hidden && open && (
            <Button
              label="Show rewards on Home"
              variant="outline"
              size="sm"
              onPress={() => void changeVisibility(false)}
            />
          )}
          {hasGift ? (
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
              Select your gift card here or at checkout. Use its full value in
              one order that meets the minimum spend. No code needed.
            </Text>
          ) : null}
          {query.isError && !recent ? (
            <Feedback
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <Skeleton height={100} radius={15} />
          ) : offers.length ? (
            visibleOffers.map((item) => (
              <Pressable
                key={item.code}
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked: wallet.selected === item.code,
                  disabled: busy,
                }}
                accessibilityHint={
                  wallet.selected === item.code
                    ? "Remove from checkout"
                    : "Select for checkout"
                }
                disabled={busy}
                onPress={() => void choose(item)}
                style={({ pressed }) => ({ opacity: pressed ? 0.86 : 1 })}
              >
                <WalletCouponTicket
                  offer={item}
                  selected={wallet.selected === item.code}
                />
              </Pressable>
            ))
          ) : (
            <View style={{ alignItems: "center", gap: 8, paddingVertical: 16 }}>
              <ClubArtwork motif="coupon" />
              <Text style={{ color: colors.muted }}>No coupons available.</Text>
            </View>
          )}
          {floating ? (
            <Button
              label="Send or use a gift card"
              variant="outline"
              size="sm"
              onPress={() =>
                closeWallet(customer ? "/loyalty?gifts=open" : "/sign-in")
              }
            />
          ) : null}
          {floating ? (
            <Button
              label="View my Club card"
              variant="ghost"
              size="sm"
              onPress={() => closeWallet("/loyalty")}
            />
          ) : null}
        </View>
      </BottomSheet>
    </>
  );
}
