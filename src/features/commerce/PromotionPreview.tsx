import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { RewardTicket } from "@/components/ui/RewardTicket";
import { money } from "./contracts";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { mediaSource } from "@/features/editorial/content";
export type PreviewOffer = {
  code?: string;
  title?: string;
  description?: string;
  banner_url?: string;
  amount_minor: number;
  minimum_minor: number;
  discount_type?: string;
  percentage_bps?: number;
  scope?: string;
  maximum_minor?: number | null;
  first_order_only?: boolean;
  expires_at?: string | null;
};
function freeDelivery(item: PreviewOffer) {
  return (
    item.scope === "delivery" &&
    item.discount_type === "percentage" &&
    item.percentage_bps === 10000 &&
    item.maximum_minor == null
  );
}
function offerDetails(
  item: PreviewOffer,
  format = (value: number) => "KES " + value.toLocaleString("en-KE"),
) {
  const value =
    item.discount_type === "percentage"
      ? `${(item.percentage_bps || 0) / 100}%`
      : format(item.amount_minor / 100);
  const expiry = item.expires_at ? new Date(item.expires_at) : null;
  const terms = [
    item.minimum_minor > 0 ? "Min. " + format(item.minimum_minor / 100) : null,
    item.maximum_minor ? "Up to " + format(item.maximum_minor / 100) : null,
    item.first_order_only ? "First order only" : null,
    expiry && Number.isFinite(expiry.getTime())
      ? "Ends " +
        expiry.toLocaleDateString("en-KE", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Africa/Nairobi",
        })
      : null,
  ].filter(Boolean);
  return { value, terms };
}

export function WalletCouponTicket({
  offer,
  selected,
  requirement,
}: {
  offer: PreviewOffer;
  selected: boolean;
  requirement?: string;
}) {
  const { colors } = useTheme();
  const { value, terms } = offerDetails(offer, money);
  const delivery = offer.scope === "delivery";
  const title = offer.title?.trim();
  return (
    <RewardTicket
      compact
      title={
        title && title !== offer.code
          ? title
          : delivery
            ? "Delivery coupon"
            : "Your coupon"
      }
      value={
        freeDelivery(offer)
          ? "Free delivery"
          : value + (delivery ? " off delivery" : " off")
      }
      detail={terms.join(" · ")}
      action={selected ? "Remove from checkout" : requirement || "Apply coupon"}
      selected={selected}
      notchColor={colors.surface}
      artwork={
        offer.banner_url &&
        /^(https:\/\/|\/v1\/content\/assets\/[a-f0-9]{64}$)/.test(
          offer.banner_url,
        ) ? (
          <LoadingImage
            source={{ uri: mediaSource(offer.banner_url) }}
            cachePolicy="memory-disk"
            contentFit="cover"
            style={{ width: "82%", aspectRatio: 1, borderRadius: 12 }}
          />
        ) : undefined
      }
    />
  );
}

export function PromotionPreview({
  offer: item,
  selected = false,
  compact = false,
  requirement,
}: {
  offer: PreviewOffer;
  selected?: boolean;
  compact?: boolean;
  requirement?: string;
}) {
  const { colors } = useTheme();
  const { value, terms } = offerDetails(item);
  const disabled = Boolean(requirement);
  const delivery = item.scope === "delivery";
  const accent = disabled
    ? colors.muted
    : delivery
      ? colors.accentStrong
      : colors.brandStrong;
  const tint = disabled
    ? colors.surfaceRaised
    : delivery
      ? colors.accentLight
      : colors.brandLight;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "stretch",
        minHeight: compact ? 68 : 78,
        borderRadius: 16,
        backgroundColor: colors.surface,
        borderColor: selected ? colors.brandStrong : colors.border,
        borderWidth: 1,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flex: 1,
          minWidth: 0,
          justifyContent: "center",
          paddingHorizontal: 12,
          paddingVertical: compact ? 10 : 13,
          gap: 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <View
            style={{
              height: 28,
              width: 28,
              borderRadius: 9,
              backgroundColor: tint,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons
              name={delivery ? "bicycle-outline" : "pricetag-outline"}
              color={accent}
              size={17}
            />
          </View>
          <Text
            style={{
              flexShrink: 1,
              color: disabled ? colors.muted : colors.ink,
              fontWeight: "700",
              fontSize: 17,
              letterSpacing: -0.4,
              lineHeight: 21,
            }}
          >
            {freeDelivery(item)
              ? "Free delivery"
              : value + (delivery ? " off delivery" : " off")}
          </Text>
        </View>
        {item.title && item.title !== item.code ? (
          <Text
            numberOfLines={2}
            style={{ color: colors.ink, fontWeight: "600", fontSize: 13 }}
          >
            {item.title}
          </Text>
        ) : null}
        {terms.length ? (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              columnGap: 9,
              rowGap: 1,
            }}
          >
            {terms.map((term) => (
              <Text
                key={term}
                style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}
              >
                {term}
              </Text>
            ))}
          </View>
        ) : null}
        {requirement ? (
          <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 12 }}>
            {requirement}
          </Text>
        ) : null}
        {!compact && item.code ? (
          <Text selectable style={{ color: colors.ink, fontSize: 12 }}>
            {item.code}
          </Text>
        ) : null}
        {!compact && item.description ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {item.description}
          </Text>
        ) : null}
        {!compact && item.banner_url ? (
          <LoadingImage
            source={{ uri: mediaSource(item.banner_url) }}
            contentFit="cover"
            style={{ width: "100%", aspectRatio: 3 }}
          />
        ) : null}
      </View>
      <View
        style={{
          justifyContent: "center",
          alignItems: "center",
          width: compact ? 72 : 82,
          backgroundColor: selected && !disabled ? colors.action : tint,
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 8,
            bottom: 8,
            borderLeftWidth: 1,
            borderStyle: "dashed",
            borderColor: selected ? colors.brandStrong : colors.borderStrong,
          }}
        />
        {([-1, 1] as const).map((side) => (
          <View
            key={side}
            style={{
              position: "absolute",
              left: -6,
              ...(side < 0 ? { top: -7 } : { bottom: -7 }),
              width: 13,
              height: 13,
              borderRadius: 7,
              backgroundColor: colors.background,
              borderColor: selected ? colors.brandStrong : colors.border,
              borderWidth: 1,
            }}
          />
        ))}
        <View
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            gap: 3,
          }}
        >
          {selected || disabled ? (
            <Ionicons
              name={disabled ? "lock-closed-outline" : "checkmark-circle"}
              size={18}
              color={disabled ? colors.muted : colors.onAction}
            />
          ) : null}
          <Text
            style={{
              fontSize: 13,
              fontWeight: "700",
              color: disabled
                ? colors.muted
                : selected
                  ? colors.onAction
                  : accent,
            }}
          >
            {disabled ? "Locked" : selected ? "Selected" : "Apply"}
          </Text>
        </View>
      </View>
    </View>
  );
}
