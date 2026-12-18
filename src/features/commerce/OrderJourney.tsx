import { OrderRefreshButton } from "./OrderRefreshButton";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "@/components/ui/Typography";
import { useToast } from "@/components/ui/Commerce";
import { tokens } from "@/theme/tokens";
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
      <View style={{ borderRadius: 30, ...tokens.shadow.floating }}>
        <LinearGradient
          colors={
            completed
              ? ["#193F36", "#28634B", "#367552"]
              : ["#32172D", "#672445", "#9E245F"]
          }
          style={styles.hero}
        >
          <View style={styles.top}>
            <Text style={styles.kicker}>MADE FOR YOUR MOMENT</Text>
            <OrderRefreshButton refresh={refresh} refreshing={refreshing} />
            <View style={styles.mark}>
              <Ionicons
                name={
                  completed
                    ? "checkmark"
                    : delivery
                      ? "bicycle-outline"
                      : "gift-outline"
                }
                size={25}
                color={completed ? "#86EFAC" : "#FFE1A8"}
              />
            </View>
          </View>
          <Text style={styles.title}>{summary.title}</Text>
          <Text style={styles.copy}>{summary.detail}</Text>
          {items.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 8 }}
            >
              {items.map((line, index) => (
                <View
                  key={index}
                  style={{
                    backgroundColor: "rgba(255,255,255,0.09)",
                    padding: 9,
                    borderRadius: 18,
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                    maxWidth: 250,
                  }}
                >
                  {line.image ? (
                    <LoadingImage
                      source={{ uri: appMedia(line.image) }}
                      contentFit="cover"
                      style={{ width: 48, height: 48, borderRadius: 13 }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 42,
                        height: 42,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons name="gift-outline" color="#FFE1A8" size={24} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: "white",
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {line.name}
                    </Text>
                    <Text style={{ color: "#F4DCE9", fontSize: 10 }}>
                      {line.quantity} × {String(line.size || "Cake")}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.pips}>
            {steps.map((step, index) => (
              <View
                key={step.label}
                style={[
                  styles.pip,
                  {
                    backgroundColor:
                      step.at && index !== currentStep
                        ? "#86EFAC"
                        : index === currentStep
                          ? "#FFFFFF"
                          : "rgba(255,255,255,0.18)",
                  },
                ]}
              />
            ))}
          </View>
          {slot &&
          trackingTime(slot.starts_at) &&
          trackingTime(slot.ends_at) ? (
            <View style={styles.row}>
              <Ionicons name="calendar-outline" size={18} color="#FFE1A8" />
              <Text
                style={{
                  color: "#FFFFFF",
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
          <Text selectable style={styles.reference}>
            {order.reference}
          </Text>
        </LinearGradient>
      </View>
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
      {sameDestination &&
      (route || (!delivery && order.snapshot?.pickup_instructions)) ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: 22,
            borderWidth: 1,
            padding: 16,
            gap: 14,
          }}
        >
          <View style={[styles.row, { alignItems: "flex-start", gap: 12 }]}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.brandLight,
              }}
            >
              <Ionicons
                name={delivery ? "location-outline" : "storefront-outline"}
                size={22}
                color={colors.brandStrong}
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={{
                  fontSize: 12,
                  lineHeight: 17,
                  fontWeight: "600",
                  color: colors.brandStrong,
                }}
              >
                {delivery ? "Delivering to" : "Pickup branch"}
              </Text>
              <Text
                selectable
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  lineHeight: 22,
                  color: colors.ink,
                }}
              >
                {route?.destination_name || order.snapshot?.pickup_instructions}
              </Text>
              {route?.destination_address &&
              route.destination_address !== route.destination_name ? (
                <Text
                  selectable
                  style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}
                >
                  {route.destination_address}
                </Text>
              ) : null}
              {!delivery &&
              route &&
              order.snapshot?.pickup_instructions &&
              ![route.destination_name, route.destination_address].includes(
                order.snapshot.pickup_instructions,
              ) ? (
                <Text
                  style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}
                >
                  {order.snapshot.pickup_instructions}
                </Text>
              ) : null}
            </View>
          </View>
          {delivery && route ? (
            <View
              style={{
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
                paddingTop: 12,
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
              }}
            >
              <Ionicons
                name="storefront-outline"
                size={16}
                color={colors.muted}
              />
              <Text
                style={{
                  flex: 1,
                  color: colors.muted,
                  fontSize: 13,
                  lineHeight: 18,
                }}
              >
                From {route.origin_name}
              </Text>
              {route.distance_meters > 0 ? (
                <Text
                  style={{ color: colors.ink, fontWeight: "600", fontSize: 13 }}
                >
                  {(route.distance_meters / 1000).toFixed(1)} km
                </Text>
              ) : null}
            </View>
          ) : null}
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
  hero: { padding: 26, borderRadius: 30, gap: 20, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  kicker: {
    flex: 1,
    fontSize: 9,
    lineHeight: 16,
    letterSpacing: 1.6,
    color: "#F6C9DC",
    fontWeight: "700",
  },
  mark: {
    width: 46,
    height: 46,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.09)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 31,
    lineHeight: 38,
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  copy: { color: "#F7DFE8", fontSize: 13, lineHeight: 22, maxWidth: 280 },
  reference: { color: "#F6C9DC", fontSize: 10, letterSpacing: 0.3 },
  pips: { flexDirection: "row", gap: 6, paddingTop: 8 },
  pip: { height: 4, flex: 1, borderRadius: 2 },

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
