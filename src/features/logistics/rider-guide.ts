import type { OdooTrip } from "./odoo-rider-api";

const minute = 60_000;
export const warningMinutes = 15;

// Dispatch windows are Nairobi wall time, even on a phone set to another zone.
// Never turn a date-only assignment, a route label or an invalid time into midnight.
export function windowEnd(date: string, slot: string) {
  const day = date.trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return;
  const midnight = Date.parse(day + "T00:00:00Z");
  if (
    !Number.isFinite(midnight) ||
    new Date(midnight).toISOString().slice(0, 10) !== day
  )
    return;
  const parts = slot
    .trim()
    .replace(/\s+EAT$/i, "")
    .split(/\s*(?:[-–—]|\bto\b)\s*/i);
  if (parts.length > 2) return;
  function clock(s: string) {
    const match = /^(\d{1,2})(?::([0-5]\d)(?::00)?)?\s*(am|pm)?$/i.exec(s);
    if (!match || (!match[2] && !match[3])) return;
    let hour = Number(match[1]);
    if (match[3]) {
      if (hour < 1 || hour > 12) return;
      hour = (hour % 12) + (match[3].toLowerCase() === "pm" ? 12 : 0);
    }
    if (hour > 23) return;
    return hour * 60 + Number(match[2] || 0);
  }
  const from = clock(parts[0]),
    to = clock(parts[parts.length - 1]);
  if (from == null || to == null || (parts.length === 2 && from === to)) return;
  return midnight + (to - 180 + (to < from ? 1440 : 0)) * minute;
}

export function nextStop(trip: OdooTrip) {
  return (
    trip.stops?.find((s) => s.state === "en_route") ??
    trip.stops?.find((s) => s.state === "planned")
  );
}

export function tripDeadline(trip: OdooTrip) {
  if (
    trip.state === "done" ||
    (trip.stop_count > 0 &&
      (trip.done_count >= trip.stop_count ||
        (trip.stops?.length === trip.stop_count && !nextStop(trip))))
  )
    return;
  return windowEnd(trip.date, trip.slot);
}

export function pickupHold(trip: OdooTrip) {
  if (trip.state !== "sent" || !trip.not_ready_stop_ids?.length) return;
  const blocked = new Set(trip.not_ready_stop_ids);
  const stops = (trip.stops ?? []).flatMap((stop, index) =>
    blocked.has(stop.id) ? ["Stop " + (index + 1) + " · " + stop.name] : [],
  );
  const missing = blocked.size - stops.length;
  if (missing > 0)
    stops.push(
      missing +
        " more " +
        (missing === 1 ? "order" : "orders") +
        " awaiting release",
    );
  const location = trip.origin.trim() || "the pickup point";
  return {
    location,
    stops,
    count: blocked.size,
    message: (
      "Pickup pending at " +
      location +
      " for " +
      trip.name +
      ". " +
      stops.join(", ") +
      ". Please check with the kitchen and confirm the release time."
    ).slice(0, 500),
  };
}

export function matchesTrip(trip: OdooTrip, filter: string) {
  const q = filter.trim().toLowerCase();
  if (!q) return true;
  return [
    trip.name,
    trip.origin,
    trip.date,
    trip.slot,
    ...(trip.stops ?? []).flatMap((s) => [s.destination, s.name]),
  ].some((v) => v?.toLowerCase().includes(q));
}

export function tripGuide(trip: OdooTrip) {
  if (trip.state === "done") return "Trip complete";
  if (trip.state === "sent") {
    if (!trip.accepted) return "Review the route and accept this trip";
    if (trip.not_ready_stop_ids.length)
      return "Wait for the kitchen to release your order";
    return "Collect your order, then start the trip";
  }
  const next = nextStop(trip);
  if (!next)
    return trip.stop_count && trip.stops?.length === trip.stop_count
      ? "Check your stops, then finish the trip"
      : "Open the route to check your stops";
  const n = (trip.stops?.indexOf(next) ?? 0) + 1;
  return "Stop " + n + " · " + (next.destination || next.name);
}

export function dispatchOrder(a: OdooTrip, b: OdooTrip) {
  return (
    Number(b.state === "started") - Number(a.state === "started") ||
    a.date.localeCompare(b.date) ||
    (tripDeadline(a) ?? Infinity) - (tripDeadline(b) ?? Infinity) ||
    a.id - b.id
  );
}

export type Ride = {
  id: string;
  name: string;
  due?: number;
  assigned: boolean;
};
export function asRide(trip: OdooTrip): Ride {
  return {
    id: String(trip.id),
    name: trip.name,
    due: tripDeadline(trip),
    assigned: trip.state === "sent" && !trip.accepted,
  };
}
export function timing(due: number | undefined, now: number) {
  if (!due || !Number.isFinite(due)) return;
  const minutes = Math.ceil((due - now) / minute);
  const level =
    now >= due
      ? "late"
      : minutes <= 5
        ? "urgent"
        : minutes <= warningMinutes
          ? "soon"
          : "scheduled";
  const label =
    level === "late"
      ? minutes === 0
        ? "Due now"
        : (minutes <= -60
            ? Math.floor(-minutes / 60) + " hr"
            : Math.abs(minutes) + " min") + " overdue"
      : minutes < 60
        ? minutes + " min left"
        : "Due " +
          new Date(due + 180 * minute).toISOString().slice(11, 16) +
          " EAT";
  return { level, label };
}

export function rideSignals(rides: Ride[], now: number) {
  return rides
    .flatMap((ride) => {
      const time = timing(ride.due, now);
      if (time && time.level !== "scheduled")
        return [
          {
            ride,
            key: ride.id + ":" + ride.due + ":" + time.level,
            title: ride.assigned ? "New trip · " + time.label : time.label,
            priority:
              time.level === "late" ? 0 : time.level === "urgent" ? 1 : 2,
          },
        ];
      return ride.assigned
        ? [{ ride, key: ride.id + ":new", title: "New trip", priority: 3 }]
        : [];
    })
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        (a.ride.due ?? Infinity) - (b.ride.due ?? Infinity),
    );
}

// Keep the OS queue small and leave room for other reminders.
export function reminders(rides: Ride[], now: number) {
  return rides
    .flatMap(({ id, due }) =>
      due && Number.isFinite(due)
        ? [warningMinutes, 5, 0].map((lead) => ({
            id,
            at: due - lead * minute,
            lead,
          }))
        : [],
    )
    .filter((r) => r.at > now + 1000)
    .sort((a, b) => a.at - b.at)
    .slice(0, 36);
}
