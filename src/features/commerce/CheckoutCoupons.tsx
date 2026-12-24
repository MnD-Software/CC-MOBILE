import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { z } from "zod";
import { api } from "@/api/client";
import { Text } from "@/components/ui/Typography";
import { Input } from "@/components/ui/Input";
import { Disclosure } from "@/components/ui/Disclosure";
import { useTheme } from "@/theme/ThemeProvider";
import { useCouponWallet, selectCouponCode } from "./coupon-wallet";
import { money } from "./contracts";
import { Skeleton } from "@/components/ui/Skeleton";
import { WalletCouponTicket } from "./PromotionPreview";

const offersSchema = z.object({
  coupons: z.array(
    z.object({
      code: z.string(),
      amount_minor: z.number(),
      saving_minor: z.number().optional(),
      title: z.string().optional(),
      expires_at: z.string().nullable().optional(),
      first_order_only: z.boolean().optional(),
      maximum_minor: z.number().nullable().optional(),
      discount_type: z.string().optional(),
      percentage_bps: z.number().optional(),
      scope: z.string().optional(),
      minimum_minor: z.number(),
      eligible: z.boolean(),
      remaining_to_minimum_minor: z.number(),
    }),
  ),
});

export function CheckoutCoupons({
  owner,
  subtotalMinor,
  code,
  onChange,
  disabled = false,
}: {
  owner: string;
  subtotalMinor: number;
  code: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const wallet = useCouponWallet(owner);
  const [showAll, setShowAll] = useState(false);
  const [walletError, setWalletError] = useState("");
  const offers = useQuery({
    queryKey: ["checkout-coupons", owner, wallet.codes, subtotalMinor],
    enabled: wallet.ready,
    staleTime: 30_000,
    queryFn: async ({ signal }) =>
      offersSchema.parse(
        await api.post(
          "/v1/account/coupons/available",
          {
            saved_codes: wallet.codes,
            subtotal_minor: subtotalMinor,
          },
          { auth: true, signal },
        ),
      ),
  });
  const coupons = [...(offers.data?.coupons ?? [])].sort(
    (a, b) =>
      Number(b.code === code) - Number(a.code === code) ||
      Number(b.eligible) - Number(a.eligible) ||
      (b.saving_minor ?? b.amount_minor) - (a.saving_minor ?? a.amount_minor),
  );
  const visibleCoupons = coupons.filter(
    (coupon, index) =>
      showAll || index === 0 || coupon.code.startsWith("gift-"),
  );
  const hasGift = coupons.some((coupon) => coupon.code.startsWith("gift-"));
  const eligible = coupons.filter((coupon) => coupon.eligible);
  const selected = coupons.find((coupon) => coupon.code === code);
  const restoredSelection = useRef(false);
  useEffect(() => {
    if (!wallet.ready || !offers.isSuccess || restoredSelection.current) return;
    restoredSelection.current = true;
    if (
      !code &&
      wallet.selected &&
      eligible.some((c) => c.code === wallet.selected)
    )
      onChange(wallet.selected);
  }, [
    wallet.ready,
    wallet.selected,
    offers.isSuccess,
    code,
    eligible,
    onChange,
  ]);
  const checkbox = (coupon: (typeof coupons)[number]) => (
    <Pressable
      key={coupon.code}
      accessibilityRole="checkbox"
      accessibilityHint={
        code === coupon.code ? "Remove from checkout" : "Select for checkout"
      }
      accessibilityState={{
        checked: code === coupon.code,
        disabled: disabled || (!coupon.eligible && code !== coupon.code),
      }}
      disabled={disabled || (!coupon.eligible && code !== coupon.code)}
      onPress={() => {
        const next = code === coupon.code ? "" : coupon.code;
        setWalletError("");
        onChange(next);
        void selectCouponCode(wallet.scope, next || null).catch(() =>
          setWalletError(
            "Your checkout selection is updated, but could not be saved for next time.",
          ),
        );
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      <WalletCouponTicket
        offer={coupon}
        selected={code === coupon.code}
        requirement={
          coupon.eligible
            ? undefined
            : coupon.remaining_to_minimum_minor > 0
              ? "Add " +
                money(coupon.remaining_to_minimum_minor / 100) +
                " to qualify"
              : "Not eligible for this order"
        }
      />
    </Pressable>
  );
  return (
    <View
      testID="checkout-coupons"
      style={{
        gap: 8,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ionicons name="ticket-outline" size={20} color={colors.brandStrong} />
        <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>
          {hasGift ? "Coupons & gift cards" : "Coupons"}
        </Text>
      </View>
      {offers.isPending ? <Skeleton height={64} radius={17} /> : null}
      {hasGift ? (
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
          Tap a gift card to apply it once. It replaces any selected coupon.
        </Text>
      ) : null}
      {visibleCoupons.map(checkbox)}
      {showAll || coupons.length > visibleCoupons.length ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            showAll ? "Show fewer coupons" : "Show all available coupons"
          }
          onPress={() => setShowAll((value) => !value)}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text
            style={{
              color: colors.brandStrong,
              fontWeight: "700",
              fontSize: 12,
            }}
          >
            {showAll ? "Show fewer" : `See all ${coupons.length} coupons`}
          </Text>
        </Pressable>
      ) : null}
      {walletError ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>{walletError}</Text>
      ) : null}
      {offers.isError ? (
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          Saved rewards could not be checked. You can still enter a code below.
        </Text>
      ) : null}
      <Disclosure
        title={
          code && !selected
            ? "Your promotion code"
            : coupons.length
              ? "Have another code?"
              : "Enter a coupon code"
        }
      >
        <Input
          label="Coupon code"
          value={code}
          onChangeText={onChange}
          editable={!disabled}
          autoCapitalize="none"
        />
      </Disclosure>
    </View>
  );
}
