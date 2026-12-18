const nairobiOffset = 3 * 60 * 60 * 1000;
export function calendarParts(value: string, withTime: boolean) {
  const parsed = Date.parse(withTime ? value : value + "T00:00:00Z");
  const wall = new Date(
    Number.isFinite(parsed)
      ? parsed + (withTime ? nairobiOffset : 0)
      : Date.now() + nairobiOffset,
  );
  return {
    year: wall.getUTCFullYear(),
    month: wall.getUTCMonth(),
    day: wall.getUTCDate(),
    hour: wall.getUTCHours(),
    minute: wall.getUTCMinutes(),
  };
}
type Parts = ReturnType<typeof calendarParts>;
export function moveMonth(parts: Parts, step: number) {
  const last = new Date(Date.UTC(parts.year, parts.month + step + 1, 0));
  return {
    ...parts,
    year: last.getUTCFullYear(),
    month: last.getUTCMonth(),
    day: Math.min(parts.day, last.getUTCDate()),
  };
}
export function calendarValue(
  { year, month, day, hour, minute }: Parts,
  withTime: boolean,
) {
  const instant = Date.UTC(year, month, day, hour, minute);
  return withTime
    ? new Date(instant - nairobiOffset).toISOString()
    : new Date(instant).toISOString().slice(0, 10);
}
