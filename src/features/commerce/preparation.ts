export const DAY_MS = 24 * 60 * 60 * 1000;

export function validRequestTime(
  value: string,
  custom = true,
  now = Date.now(),
) {
  const instant = Date.parse(value);
  return instant > now && (!custom || instant >= now + DAY_MS);
}

export function firstRequestTime(custom: boolean, now = Date.now()) {
  return new Date(Math.ceil((now + (custom ? DAY_MS : 0) + 1) / 60000) * 60000);
}

export function requestTimeLabel(value: Date) {
  return (
    value.toLocaleString("en-KE", {
      timeZone: "Africa/Nairobi",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }) + " EAT"
  );
}

/** Calendar date in Nairobi, independent of a travelling customer's device zone. */
export function isNairobiToday(value: string, now = Date.now()) {
  const day = (instant: number) => Math.floor((instant + 3 * 3600000) / DAY_MS);
  return day(Date.parse(value)) === day(now);
}
