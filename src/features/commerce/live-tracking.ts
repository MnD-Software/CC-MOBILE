import type { AppOrder } from "./app-orders";
export type RiderPoint = {
  latitude: number;
  longitude: number;
  accuracy: number;
  recorded_at: string;
  stale: boolean;
};
export type MapPoint = { latitude: number; longitude: number };
export type LiveMapProps = {
  position: RiderPoint | null;
  destination: MapPoint | null;
};
export const tripStageLabel = (status: string) =>
  ({
    assigned: "Rider assigned",
    accepted: "Rider accepted",
    collected: "Collected from the kitchen",
    in_transit: "On the way",
    delivered: "Delivered",
    failed: "Delivery needs attention",
    rescheduled: "Delivery rescheduled",
    cancelled: "Assignment cancelled",
  })[status] ?? "Preparing your delivery";
export function visibleRiderPoint(
  point: RiderPoint | null | undefined,
  now = Date.now(),
): RiderPoint | null {
  if (!point) return null;
  const age = now - Date.parse(point.recorded_at);
  if (!Number.isFinite(age) || age > 900_000 || age < -15_000) return null;
  return { ...point, stale: point.stale || age > 90_000 };
}
export function trackingDestination(order: AppOrder): MapPoint | null {
  // Staff-entered dispatch overrides may not match the checkout pin; never imply a route to it.
  const pin = order.snapshot?.checkout.delivery_location;
  return (
    order.snapshot?.route?.destination ??
    (pin &&
    typeof pin === "object" &&
    "latitude" in pin &&
    "longitude" in pin &&
    typeof pin.latitude === "number" &&
    typeof pin.longitude === "number"
      ? { latitude: pin.latitude, longitude: pin.longitude }
      : null)
  );
}

// The map supplies GPS fixes, not the rider's road itinerary.
export function riderDistance(
  point: RiderPoint | null,
  destination: MapPoint | null,
) {
  if (
    !point ||
    !destination ||
    point.stale ||
    !Number.isFinite(point.accuracy) ||
    point.accuracy < 0 ||
    point.accuracy > 100
  )
    return null;
  if (
    [point, destination].some(
      (p) => !(Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180),
    )
  )
    return null;
  const rad = Math.PI / 180;
  const a =
    Math.sin(((point.latitude - destination.latitude) * rad) / 2) ** 2 +
    Math.cos(point.latitude * rad) *
      Math.cos(destination.latitude * rad) *
      Math.sin(((point.longitude - destination.longitude) * rad) / 2) ** 2;
  const metres = 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
  if (metres < Math.max(150, point.accuracy * 2)) return "Near your pin";
  return (metres / 1000).toFixed(1) + " km in a straight line";
}
