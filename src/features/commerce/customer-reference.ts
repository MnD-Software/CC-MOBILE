type OrderIdentity = { reference: string; order_number?: string };

export function isOrderReference(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^(?:APP-[A-Za-z0-9-]{1,46}|CC\d{6,10})$/.test(value)
  );
}

/** Only server-issued numbers are routable. A shortened legacy label is display-only. */
export function orderLink(order: OrderIdentity) {
  return order.order_number && /^CC\d{6,10}$/.test(order.order_number)
    ? order.order_number
    : order.reference;
}

export function orderLabel(order: OrderIdentity) {
  const number = orderLink(order);
  return number.length > 16 ? "…" + number.slice(-8) : number;
}

export function receiptLabel(order: OrderIdentity) {
  const number = orderLabel(order);
  return /^CC\d{6,10}$/.test(number) ? "R" + number.slice(2) : number;
}

const orderDate = new Intl.DateTimeFormat("en-KE", {
  timeZone: "Africa/Nairobi",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const orderTime = new Intl.DateTimeFormat("en-KE", {
  timeZone: "Africa/Nairobi",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

// Keep the calendar tile and time on the same Nairobi day across device time zones.
export function orderCalendar(created: string) {
  const date = new Date(created);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = orderDate.formatToParts(date);
  const part = (kind: string) =>
    parts.find((p) => p.type === kind)?.value ?? "";
  const currentYear = orderDate
    .formatToParts(new Date())
    .find((p) => p.type === "year")?.value;
  return {
    day: part("day"),
    month: part("month"),
    year: part("year") === currentYear ? "" : part("year"),
    time: orderTime.format(date),
  };
}

export function orderTimestamp(created: string) {
  const date = new Date(created);
  if (!Number.isFinite(date.getTime())) return "";
  return orderDate.format(date) + " · " + orderTime.format(date);
}
