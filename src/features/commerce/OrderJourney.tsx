import { OrderRefreshButton } from "./OrderRefreshButton";
import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/ui/Typography";
import { useToast } from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";

import type { AppOrder } from "./app-orders";
import { orderTracking, trackingSummary, trackingTime } from "./order-tracking";

import { useScreenActive } from "@/design/useScreenActive";
import { LiveDeliveryMap } from "./LiveDeliveryMap";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { appMedia } from "./app-media";
import {
  tripStageLabel,
  visibleRiderPoint,
  trackingDestination,
} from "./live-tracking";

export function OrderJourney({
  order,
  refresh,
  refreshing,
}: {
  order: AppOrder;
  refresh: () => Promise<unknown> | void;
  refreshing: boolean;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const active = useScreenActive();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    setNow(Date.now());
    return () => clearInterval(timer);
  }, [active]);
  const steps = orderTracking(order);
  const trips = (order.deliveries ?? []).filter(
    (trip) => trip.status !== "cancelled",
  );
  const moving = trips.find(
    (trip) =>
      trip.position && ["collected", "in_transit"].includes(trip.status),
  );
  const point =
    order.status === "completed"
      ? null
      : visibleRiderPoint(moving?.position, now);
  const delivery = order.snapshot?.checkout.fulfilment === "delivery";
  const destination =
    !trips.length ||
    (moving
      ? moving.destination_matches_checkout
      : trips.some((trip) => trip.destination_matches_checkout))
      ? trackingDestination(order)
      : null;
  const completed = order.status === "completed";
  const summary = trackingSummary(order);
  const current = steps.reduce(
    (last, step, index) => (step.at ? index : last),
    -1,
  );
  const currentStep = completed ? -1 : current;
  const accent = summary.attention
    ? colors.warning
    : completed
      ? colors.success
      : colors.brandStrong;
  const tint = summary.attention
    ? colors.warningLight
    : completed
      ? colors.successLight
      : colors.brandLight;
  const slot = order.snapshot?.fulfilment_window;
  const route = order.snapshot?.route;
  const sameDestination =
    !trips.length || trips.every((trip) => trip.destination_matches_checkout);
  const items =
    order.snapshot?.lines?.map((line) => ({
      name: line.name,
      quantity: line.quantity,
      image: line.image,
      size: String(line.selection.size || ""),
    })) ??
    order.items ??
    [];
  const riders = trips.flatMap((trip, index) =>
    trip.rider
      ? [
          {
            id: trip.id,
            ...trip.rider,
            stage: tripStageLabel(trip.status),
            number: index + 1,
          },
        ]
      : [],
  );
  if (!riders.length && order.dispatch)
    riders.push({
      id: "dispatch",
      role: "rider",
      name: order.dispatch.rider_name,
      phone: order.dispatch.rider_phone,
      stage: "Assigned",
      number: 1,
    });
  const phoneCall = async (phone: string) => {
    try {
      await Linking.openURL("tel:" + phone.replace(/[^+0-9]/g, ""));
    } catch {
      toast("Could not start a call. Use the number shown instead.");
    }
  };
  return (
    <View testID="order-journey" style={{ gap: 18 }}>
      <LinearGradient
        colors={[tint, colors.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={{
          padding: 17,
          gap: 13,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ color: accent, fontWeight: "600", fontSize: 13 }}>
              {delivery
                ? "Delivery"
                : order.snapshot?.checkout.fulfilment === "pickup"
                  ? "Pickup"
                  : "Order"}
            </Text>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{
                color: colors.ink,
                fontSize: 26,
                lineHeight: 30,
                fontWeight: "700",
                letterSpacing: -0.7,
              }}
            >
              {summary.title}
            </Text>
          </View>
          <OrderRefreshButton
            refresh={refresh}
            refreshing={refreshing}
            tint={accent}
            background={colors.surface}
          />
        </View>
        <Text style={{ fontSize: 14, lineHeight: 20, color: colors.muted }}>
          {summary.detail}
        </Text>
        <View style={{ flexDirection: "row", gap: 5 }} accessible={false}>
          {steps.map((step, index) => (
            <View
              key={step.label}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 4,
                backgroundColor: step.at ? accent : colors.border,
              }}
            />
          ))}
        </View>
        {slot && trackingTime(slot.starts_at) && trackingTime(slot.ends_at) ? (
          <View style={styles.row}>
            <Ionicons name="calendar-outline" size={18} color={accent} />
            <Text
              style={{
                color: colors.ink,
                flex: 1,
                fontWeight: "600",
                fontSize: 14,
              }}
            >
              {slot.label}
              {"\n"}
              {trackingTime(slot.starts_at)}
              {" \u2013 "}
              {trackingTime(slot.ends_at, false)}
            </Text>
          </View>
        ) : null}
        <Text selectable style={{ color: colors.muted, fontSize: 12 }}>
          {order.reference}
        </Text>
      </LinearGradient>
      {summary.showMap && point ? (
        <View style={{ gap: 8 }}>
          <LiveDeliveryMap position={point} destination={destination} />
          <View style={styles.row}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: point.stale ? colors.warning : colors.success,
              }}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={{
                flex: 1,
                color: colors.muted,
                fontSize: 12,
                lineHeight: 18,
              }}
            >
              {point.stale
                ? "Last known rider location"
                : "Rider location updated"}{" "}
              {trackingTime(point.recorded_at, false)}
              {"  \u00b7  "}
              {Math.round(point.accuracy)} m accuracy
            </Text>
          </View>
        </View>
      ) : summary.showMap ? (
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          Live location will appear when the rider shares it.
        </Text>
      ) : null}
      {riders.map((rider) => (
        <View
          key={rider.id}
          style={[
            styles.row,
            styles.panel,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <View
            style={[styles.avatar, { backgroundColor: colors.accentLight }]}
          >
            <Text
              style={{
                color: colors.accentStrong,
                fontWeight: "700",
                fontSize: 17,
              }}
            >
              {rider.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {rider.role === "driver" ? "Your driver" : "Your rider"}
              {trips.length > 1 ? "  \u00b7  Delivery " + rider.number : ""}
            </Text>
            <Text
              style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}
            >
              {rider.name}
            </Text>
            <Text style={{ fontSize: 13, color: colors.muted }}>
              {rider.stage}
            </Text>
            {rider.phone ? (
              <Text selectable style={{ color: colors.ink, fontSize: 13 }}>
                {rider.phone}
              </Text>
            ) : null}
          </View>
          {rider.phone ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Call " + rider.name}
              onPress={() => void phoneCall(rider.phone)}
              style={({ pressed }) => [
                styles.avatar,
                { backgroundColor: colors.action, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="call" size={20} color={colors.onAction} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {delivery && route && sameDestination ? (
        <View style={[styles.row, { alignItems: "flex-start" }]}>
          <Ionicons
            name="location-outline"
            size={22}
            color={colors.brandStrong}
          />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              From {route.origin_name}
            </Text>
            <Text
              style={{ color: colors.ink, fontWeight: "600", fontSize: 15 }}
            >
              {route.destination_name}
            </Text>
            {route.destination_address &&
            route.destination_address !== route.destination_name ? (
              <Text
                style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}
              >
                {route.destination_address}
              </Text>
            ) : null}
          </View>
        </View>
      ) : !delivery && order.snapshot?.pickup_instructions ? (
        <View style={styles.row}>
          <Ionicons
            name="storefront-outline"
            size={23}
            color={colors.brandStrong}
          />
          <Text
            style={{ flex: 1, color: colors.ink, fontSize: 14, lineHeight: 21 }}
          >
            {order.snapshot.pickup_instructions}
          </Text>
        </View>
      ) : null}
      {items.length ? (
        <View style={{ gap: 10 }}>
          {items.map((item, index) => (
            <View key={index} style={styles.row}>
              {item.image ? (
                <LoadingImage
                  source={{ uri: appMedia(item.image) }}
                  contentFit="cover"
                  style={{ height: 54, width: 54, borderRadius: 13 }}
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: colors.brandLight },
                  ]}
                >
                  <Ionicons
                    name="gift-outline"
                    size={23}
                    color={colors.brandStrong}
                  />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{ fontWeight: "600", fontSize: 15, color: colors.ink }}
                >
                  {item.name}
                </Text>
                <Text style={{ fontSize: 13, color: colors.muted }}>
                  Qty {item.quantity}
                  {item.size ? "  \u00b7  " + item.size : ""}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <View
        style={[
          { borderWidth: 1, borderRadius: 25, padding: 20 },
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text
          style={{
            color: colors.ink,
            fontSize: 19,
            fontWeight: "700",
            marginBottom: 12,
          }}
        >
          Your cake&apos;s journey
        </Text>
        {steps.map((step, index) => (
          <View
            key={step.label}
            style={{ flexDirection: "row", gap: 16, minHeight: 64 }}
          >
            <View style={{ alignItems: "center", width: 24 }}>
              <Ionicons
                name={
                  step.at && index !== currentStep
                    ? "checkmark-circle"
                    : index === currentStep
                      ? "radio-button-on"
                      : "ellipse-outline"
                }
                size={23}
                color={
                  step.at && index !== currentStep
                    ? colors.success
                    : index === currentStep
                      ? colors.brandStrong
                      : colors.borderStrong
                }
              />
              {index < steps.length - 1 ? (
                <View
                  style={{
                    width: 1,
                    flex: 1,
                    backgroundColor:
                      step.at && steps[index + 1]?.at
                        ? colors.success
                        : colors.border,
                    marginVertical: 5,
                  }}
                />
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 5, paddingBottom: 22 }}>
              <Text
                style={{
                  color:
                    step.at && index !== currentStep
                      ? colors.success
                      : index === currentStep
                        ? colors.brandStrong
                        : colors.muted,
                  fontWeight: step.at ? "700" : "400",
                  fontSize: 14,
                }}
              >
                {step.label}
              </Text>
              {step.at ? (
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  {trackingTime(step.at)}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
        {trips.map((trip, index) => (
          <View
            key={trip.id}
            style={{
              gap: 8,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
              paddingTop: 13,
            }}
          >
            <Text
              style={{ color: colors.ink, fontWeight: "600", fontSize: 14 }}
            >
              {trips.length > 1 ? "Delivery " + (index + 1) + "  \u00b7  " : ""}
              {tripStageLabel(trip.status)}
            </Text>
            {trip.events.map((event, i) => (
              <View key={i} style={styles.row}>
                <Text style={{ flex: 1, fontSize: 13, color: colors.muted }}>
                  {tripStageLabel(event.status)}
                </Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>
                  {trackingTime(event.at)}
                </Text>
              </View>
            ))}
            {trackingTime(trip.scheduled_at) ? (
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                Scheduled {trackingTime(trip.scheduled_at)}
                {trip.slot ? "  \u00b7  " + trip.slot : ""}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  panel: { borderWidth: 1, borderRadius: 18, padding: 14 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
});
