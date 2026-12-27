import { deliveryEstimate } from "@/native/order-activity-controller";
import { pickupDetails } from "./pickup-details";
import { OrderRefreshButton } from "./OrderRefreshButton";
import { orderLabel } from "./customer-reference";
import { useEffect, useState } from "react";
import { OrderItems } from "./OrderItems";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LoadingImage } from "@/components/ui/LoadingImage";
import { appMedia } from "./app-media";
import { Text } from "@/components/ui/Typography";
import { useToast } from "@/components/ui/Commerce";
import { useTheme } from "@/theme/ThemeProvider";

import type { AppOrder } from "./app-orders";
import { orderTracking, trackingSummary, trackingTime } from "./order-tracking";

import { useScreenActive } from "@/design/useScreenActive";
import { LiveDeliveryMap } from "./LiveDeliveryMap";
import {
  tripStageLabel,
  riderDistance,
  visibleRiderPoint,
  trackingDestination,
} from "./live-tracking";

export function OrderJourney({
  order,
  refresh,
  refreshing,
  items = "summary",
}: {
  order: AppOrder;
  refresh: () => Promise<unknown> | void;
  refreshing: boolean;
  items?: "summary" | "full" | "hidden";
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const active = useScreenActive();
  const [inspected, setInspected] = useState<{
    key: string;
    index: number;
  } | null>(null);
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
  const estimate =
    point && !point.stale && destination && trips.length === 1
      ? deliveryEstimate(order, now)
      : undefined;
  const distance = riderDistance(point, destination);
  const current = steps.reduce(
    (last, step, index) => (step.at ? index : last),
    -1,
  );
  const currentStep = completed ? -1 : current;
  const stageKey = order.reference + "-" + order.status + "-" + current;
  const selectedStage =
    inspected?.key === stageKey && steps[inspected.index]
      ? inspected.index
      : current;
  const slot = order.snapshot?.fulfilment_window;
  const route = order.snapshot?.route;
  const pickup = pickupDetails(order.snapshot);
  const sameDestination =
    !trips.length || trips.every((trip) => trip.destination_matches_checkout);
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
  const first = order.items?.[0] ?? order.snapshot?.lines[0];
  const accent = summary.attention
    ? colors.warning
    : completed
      ? colors.success
      : colors.brandStrong;
  const service = delivery
    ? "Delivery"
    : order.snapshot?.checkout.fulfilment === "pickup"
      ? "Pickup"
      : "Order";
  const request = order.snapshot?.checkout.requested_at;
  const schedule =
    slot && trackingTime(slot.starts_at) && trackingTime(slot.ends_at)
      ? [
          slot.label,
          trackingTime(slot.starts_at) +
            " \u2013 " +
            trackingTime(slot.ends_at, false),
        ]
          .filter(Boolean)
          .join(" \u00b7 ")
      : typeof request === "string" && trackingTime(request)
        ? "Requested " + trackingTime(request)
        : "";
  return (
    <View testID="order-journey" style={{ gap: 12 }}>
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.row}>
          <View style={[styles.mark, { backgroundColor: colors.brandLight }]}>
            {first?.image ? (
              <LoadingImage
                source={{ uri: appMedia(first.image) }}
                contentFit="cover"
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <Ionicons
                name={delivery ? "bicycle-outline" : "gift-outline"}
                size={24}
                color={colors.brandStrong}
              />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text
              selectable
              style={{
                fontSize: 12,
                color: accent,
                fontWeight: "700",
                letterSpacing: 0.2,
              }}
            >
              {service}
              {" \u00b7 "}
              {orderLabel(order)}
            </Text>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{
                color: colors.ink,
                fontSize: 20,
                lineHeight: 25,
                fontWeight: "700",
                letterSpacing: -0.45,
              }}
            >
              {summary.title}
            </Text>
          </View>
          <OrderRefreshButton
            refresh={refresh}
            refreshing={refreshing}
            tint={colors.brandStrong}
            background={colors.brandLight}
          />
        </View>
        {!summary.attention && current >= 0 ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {steps.map((step, index) => {
                const selected = index === selectedStage;
                const tone = step.at
                  ? index === currentStep
                    ? accent
                    : colors.success
                  : colors.muted;
                const icon = (
                  [
                    "receipt-outline",
                    "checkmark-circle-outline",
                    "restaurant-outline",
                    delivery ? "gift-outline" : "storefront-outline",
                    ...(delivery ? ["bicycle-outline" as const] : []),
                    "flag-outline",
                  ] as const
                )[index];
                return (
                  <Pressable
                    key={step.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={
                      step.label +
                      ", " +
                      (step.at ? trackingTime(step.at) : "No recorded time")
                    }
                    onPress={() =>
                      setInspected(selected ? null : { key: stageKey, index })
                    }
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        position: "absolute",
                        height: 2,
                        left: index === 0 ? "50%" : "0%",
                        right: index === steps.length - 1 ? "50%" : "0%",
                        backgroundColor: step.at
                          ? colors.success
                          : colors.border,
                      }}
                    />
                    <View
                      style={{
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected
                          ? accent
                          : step.at
                            ? tone
                            : colors.border,
                        backgroundColor: selected
                          ? colors.brandLight
                          : colors.surface,
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons
                        name={icon}
                        size={17}
                        color={selected ? accent : tone}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  flex: 1,
                  color: colors.ink,
                  fontWeight: "700",
                  fontSize: 13,
                }}
              >
                {selectedStage === current ? "Latest · " : ""}
                {steps[selectedStage].label}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {steps[selectedStage].at
                  ? trackingTime(steps[selectedStage].at, false)
                  : selectedStage > current
                    ? "Upcoming"
                    : "Time unavailable"}
              </Text>
            </View>
          </View>
        ) : null}
        <Text style={{ fontSize: 13, lineHeight: 18, color: colors.muted }}>
          {summary.detail}
        </Text>
        {schedule ? (
          <View
            style={[
              styles.row,
              {
                backgroundColor: colors.brandLight,
                borderRadius: 13,
                paddingHorizontal: 12,
                paddingVertical: 9,
                gap: 8,
              },
            ]}
          >
            <Ionicons
              name="calendar-outline"
              size={17}
              color={colors.brandStrong}
            />
            <Text
              style={{
                flex: 1,
                color: colors.ink,
                fontWeight: "600",
                fontSize: 13,
                lineHeight: 18,
              }}
            >
              {schedule}
            </Text>
          </View>
        ) : null}
      </View>
      {summary.showMap && point ? (
        <View style={{ gap: 8 }}>
          {estimate ? (
            <View
              style={{
                backgroundColor: colors.brandLight,
                borderRadius: 18,
                paddingHorizontal: 16,
                paddingVertical: 12,
                gap: 2,
              }}
            >
              <Text
                style={{
                  color: colors.brandStrong,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                Estimated arrival
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: colors.ink, fontSize: 21, fontWeight: "800" }}
              >
                {estimate.label}
              </Text>
            </View>
          ) : null}
          {distance ? (
            <View style={styles.row}>
              <Ionicons
                name="navigate-circle-outline"
                color={colors.brandStrong}
                size={20}
              />
              <Text
                style={{
                  flex: 1,
                  fontWeight: "700",
                  fontSize: 13,
                  color: colors.ink,
                }}
              >
                {distance}
              </Text>
            </View>
          ) : null}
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
              {point.stale ? " · Waiting for a fresh location" : null}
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
      (route || (!delivery && (pickup.name || pickup.instruction))) ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: 18,
            borderWidth: 1,
            padding: 13,
            gap: 10,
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
              {delivery || pickup.name ? (
                <Text
                  selectable
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    lineHeight: 21,
                    color: colors.ink,
                  }}
                >
                  {delivery ? route?.destination_name : pickup.name}
                </Text>
              ) : null}
            </View>
            {!delivery && pickup.mapQuery ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={"Directions to " + pickup.name}
                onPress={() =>
                  void Linking.openURL(
                    "https://www.google.com/maps/dir/?api=1&destination=" +
                      encodeURIComponent(pickup.mapQuery),
                  ).catch(() =>
                    toast("Couldn’t open Maps. Select the address to copy it."),
                  )
                }
                style={({ pressed }) => ({
                  minWidth: 44,
                  minHeight: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Ionicons
                  name="navigate-circle"
                  size={27}
                  color={colors.brandStrong}
                />
                <Text
                  style={{
                    color: colors.brandStrong,
                    fontWeight: "700",
                    fontSize: 11,
                  }}
                >
                  Directions
                </Text>
              </Pressable>
            ) : null}
          </View>
          {delivery &&
          route?.destination_address &&
          route.destination_address !== route.destination_name ? (
            <Text
              selectable
              style={{ fontSize: 13, lineHeight: 18, color: colors.muted }}
            >
              {route.destination_address}
            </Text>
          ) : null}
          {!delivery && pickup.address ? (
            <Text
              selectable
              style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}
            >
              {pickup.address}
            </Text>
          ) : null}
          {!delivery && pickup.instruction && !completed ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderColor: colors.border,
                paddingTop: 9,
              }}
            >
              <Ionicons
                name="receipt-outline"
                size={16}
                color={colors.brandStrong}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  lineHeight: 17,
                  color: colors.muted,
                }}
              >
                {pickup.instruction}
              </Text>
            </View>
          ) : null}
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
      {items !== "hidden" && (
        <OrderItems
          key={order.reference}
          order={order}
          summaryOnly={items === "summary"}
          showRequestedTime={!schedule}
        />
      )}
      <View
        style={[
          { borderWidth: 1, borderRadius: 19, padding: 14 },
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text
          style={{
            color: colors.ink,
            fontSize: 16,
            fontWeight: "700",
            marginBottom: 12,
          }}
        >
          Your cake&apos;s journey
        </Text>
        {steps.map((step, index) => (
          <View
            key={step.label}
            style={{
              flexDirection: "row",
              gap: 9,
              minHeight: index === steps.length - 1 ? 26 : 40,
            }}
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
                size={20}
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
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "flex-start",
                flexWrap: "wrap",
                columnGap: 6,
                rowGap: 2,
                paddingBottom: 10,
              }}
            >
              <Text
                style={{
                  color:
                    step.at && index !== currentStep
                      ? colors.success
                      : index === currentStep
                        ? colors.brandStrong
                        : colors.muted,
                  fontWeight: step.at ? "600" : "400",
                  flexGrow: 1,
                  flexShrink: 1,
                  fontSize: 13,
                  lineHeight: 19,
                }}
              >
                {step.label}
              </Text>
              {step.at ? (
                <Text
                  style={{
                    color: colors.muted,
                    fontSize: 11,
                    lineHeight: 19,
                    fontVariant: ["tabular-nums"],
                  }}
                >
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
              gap: 7,
              borderRadius: 14,
              backgroundColor: colors.surfaceRaised,
              padding: 12,
              marginTop: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                marginBottom: 3,
              }}
            >
              <Ionicons
                name="bicycle-outline"
                color={colors.brandStrong}
                size={20}
              />
              <Text
                style={{
                  flex: 1,
                  color: colors.ink,
                  fontWeight: "700",
                  fontSize: 14,
                }}
              >
                {trips.length > 1
                  ? "Delivery " + (index + 1) + "  \u00b7  "
                  : ""}
                {tripStageLabel(trip.status)}
              </Text>
            </View>
            {trip.events.map((event, i) => (
              <View key={i} style={styles.row}>
                <Text style={{ flex: 1, fontSize: 13, color: colors.muted }}>
                  {tripStageLabel(event.status)}
                </Text>
                <Text
                  style={{
                    maxWidth: "47%",
                    textAlign: "right",
                    fontVariant: ["tabular-nums"],
                    fontSize: 12,
                    color: colors.muted,
                  }}
                >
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
  hero: { padding: 14, borderRadius: 20, borderWidth: 1, gap: 11 },
  mark: {
    width: 54,
    height: 54,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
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
