import type { Celebration } from "../account/club-api";

const dayMs = 86400000;
const eastAfrica = 3 * 3600000;

// Sort annual occasions by the bakery's calendar, including customers abroad.
export function upcomingDates(items: readonly Celebration[], now = Date.now()) {
  const local = new Date(now + eastAfrica);
  const year = local.getUTCFullYear();
  const today = Date.UTC(year, local.getUTCMonth(), local.getUTCDate());
  return items
    .flatMap((item) => {
      const { month, day } = item;
      if (
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > new Date(Date.UTC(2000, month, 0)).getUTCDate()
      )
        return [];
      const inYear = (y: number) =>
        Date.UTC(
          y,
          month - 1,
          Math.min(day, new Date(Date.UTC(y, month, 0)).getUTCDate()),
        );
      let date = inYear(year);
      if (date < today) date = inYear(year + 1);
      const days = (date - today) / dayMs;
      const morning = date + 9 * 3600000 - eastAfrica;
      return [
        {
          ...item,
          days,
          dayLabel:
            days === 0
              ? "Today"
              : days === 1
                ? "Tomorrow"
                : "In " + days + " days",
          dateLabel: new Date(date).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          }),
          planAt: new Date(date + 12 * 3600000 - eastAfrica).toISOString(),
          giftAt:
            morning > now && morning <= now + 366 * dayMs
              ? new Date(morning).toISOString()
              : "",
        },
      ];
    })
    .sort((a, b) => a.days - b.days);
}
export function giftDelivery(value?: string, now = Date.now()) {
  const at = Date.parse(value ?? "");
  return at > now && at <= now + 366 * dayMs ? new Date(at).toISOString() : "";
}
