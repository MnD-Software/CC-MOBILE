import { performHaptic } from "@/design/haptics";
import { LinearGradient } from "expo-linear-gradient";
import { ClubArtwork } from "@/components/ui/ClubArtwork";
import { SimbaBadge } from "@/features/account/PinkSimba";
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
  const badgeWidth = count > 99 && !selected ? 32 : 24;
  const labelWidth = Math.min(
    Math.round(96 * Math.min(fontScale, 1.35)),
    Math.floor(width * 0.75) - 64 - badgeWidth - 52,
  );
  const travel = 16 + labelWidth + badgeWidth;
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
  // One reversible animation owns the hit area, copy and badge. The right edge
  // stays fixed while the mascot travels with the leading edge of the capsule.
  const frame = useAnimatedStyle(() => ({
    width: 48 + travel * progress.value,
  }));
  const label = useAnimatedStyle(() => ({
    opacity: Math.max(0, (progress.value - 0.68) / 0.32),
    width: Math.max(0, labelWidth - travel * (1 - progress.value)),
  }));
  const badge = useAnimatedStyle(() => ({
    transform: [
      { translateX: 15 * (1 - progress.value) },
      { translateY: -18 * (1 - progress.value) },
      { scale: 0.88 + 0.12 * progress.value },
    ],
  }));
  return (
    <Animated.View style={frame} pointerEvents="none">
      <LinearGradient
        colors={["#D91479", "#B40060", "#850340"]}
        start={{ x: 0, y: 0.35 }}
        end={{ x: 1, y: 0.85 }}
        style={{
          minHeight: 46,
          height: 48,
          borderRadius: 26,
          borderColor: "#FFFFFFA6",
          borderWidth: 1,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 4,
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FFF3DF",
            borderRadius: 19,
          }}
        >
          <SimbaBadge kind="rewards" size={35} />
        </View>
        <Animated.View
          style={[
            { position: "absolute", left: 50, overflow: "hidden" },
            label,
          ]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.35}
            style={{
              color: "#FFFFFF",
              width: labelWidth,
              fontWeight: "700",
              fontSize: 13,
              textAlign: "center",
            }}
          >
            Your rewards
          </Text>
        </Animated.View>
      </LinearGradient>
      <Animated.View
        style={[
          {
            position: "absolute",
            right: 9,
            top: 12,
            width: badgeWidth,
            height: 24,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FFF1CE",
            borderColor: "#FFFFFF",
            borderWidth: 1.5,
          },
          badge,
        ]}
      >
        {selected ? (
          <Ionicons name="checkmark" size={15} color="#821047" />
        ) : (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.15}
            style={{ fontSize: 12, fontWeight: "800", color: "#821047" }}
          >
            {count > 99 ? "99+" : count}
          </Text>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const offer = z.object({
  code: z.string().min(1).max(100),
  personal: z.boolean().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  banner_url: z.string().optional(),
  amount_minor: z.number(),
  minimum_minor: z.number(),
  discount_type: z.string().optional(),
  percentage_bps: z.number().optional(),
  scope: z.string().optional(),
  maximum_minor: z.number().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  first_order_only: z.boolean().optional(),
});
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
  const [busy, setBusy] = useState(false);
  const active = useScreenActive();
  const query = useQuery({
    queryKey: ["discoverable-promotions", customer?.id, wallet.codes],
    enabled: active && wallet.ready && (!floating || !!customer),
    staleTime: 30000,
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
      return z.array(offer).parse(result.coupons);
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
  const showEntry =
    !query.isPending &&
    !query.isError &&
    offers.length > 0 &&
    (!floating || !hidden);
  if (!open && !showEntry) return null;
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hide rewards from Home"
              accessibilityHint="Your coupons stay in Club. New rewards will appear on Home."
              onPress={() => void changeVisibility(true)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                marginTop: 8,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  alignItems: "center",
                  justifyContent: "center",
                  ...tokens.shadow.subtle,
                }}
              >
                <Ionicons name="close" color={colors.ink} size={17} />
              </View>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Your rewards, ${offers.length} available offers${selected ? ", one selected for checkout" : ""}`}
            onPress={() => setOpen(true)}
            style={({ pressed }) =>
              floating
                ? {
                    borderRadius: 26,
                    paddingRight: 8,
                    paddingTop: 8,
                    overflow: "visible",
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                    ...tokens.shadow.floating,
                    shadowRadius: 9,
                    shadowOffset: { width: 0, height: 4 },
                    shadowColor: "#740539",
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
                    paddingHorizontal: 13,
                    paddingVertical: 10,
                    borderRadius: 19,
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
                <ClubArtwork motif="coupon" />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    style={{
                      color: colors.ink,
                      fontWeight: "700",
                      fontSize: 15,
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
        </View>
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
          {!floating && hidden && (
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
          {query.isError ? (
            <Feedback
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          ) : query.isPending ? (
            <Skeleton height={100} radius={15} />
          ) : offers.length ? (
            offers.map((item) => (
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
