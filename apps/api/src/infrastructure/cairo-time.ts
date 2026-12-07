/** Date-specific minute timeline; never assumes Cairo has a fixed UTC offset. */
export const universityTimezone = "Africa/Cairo" as const;
const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: universityTimezone,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
function partsAt(instant: number) {
  const parts = formatter.formatToParts(new Date(instant));
  const part = (name: string) => parts.find((part) => part.type === name)!.value;
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minute: Number(part("hour")) * 60 + Number(part("minute")),
  };
}
export type TimeRange = { startsAt: Date; endsAt: Date };
export function cairoLocalParts(instant: Date) {
  return partsAt(instant.getTime());
}
export function nextCalendarDate(date: string) {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}
function dayStart(date: string) {
  const noon = Date.parse(`${date}T12:00:00Z`);
  let low = noon - 48 * 3600000;
  let high = noon + 48 * 3600000;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (partsAt(middle).date < date) low = middle + 1;
    else high = middle;
  }
  return low;
}
export function cairoDay(date: string) {
  // These public helpers are also consumed outside HTTP routes.
  if (
    !/^20\d\d-\d\d-\d\d$|^2100-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(`${date}T12:00:00Z`)) ||
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new Error("Expected a valid calendar date between 2000 and 2100.");
  const startsAt = dayStart(date);
  const endsAt = dayStart(nextCalendarDate(date));
  const minutes: { at: number; minute: number }[] = [];
  for (let at = startsAt; at < endsAt; at += 60000)
    minutes.push({ at, minute: partsAt(at).minute });
  const cache = new Map<string, TimeRange[]>();
  return {
    startsAt: new Date(startsAt),
    endsAt: new Date(endsAt),
    day: new Date(`${date}T12:00:00Z`).getUTCDay(),
    /** Gaps contribute no time; repeated wall-clock minutes occupy both real occurrences. */
    wallRanges(startTime: string, endTime: string): TimeRange[] {
      const key = `${startTime}-${endTime}`;
      const cached = cache.get(key);
      if (cached) return cached;
      const asMinutes = (value: string) =>
        Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
      const start = asMinutes(startTime),
        end = asMinutes(endTime);
      const ranges: TimeRange[] = [];
      for (const tick of minutes) {
        if (tick.minute < start || tick.minute >= end) continue;
        const previous = ranges.at(-1);
        if (previous?.endsAt.getTime() === tick.at) previous.endsAt = new Date(tick.at + 60000);
        else ranges.push({ startsAt: new Date(tick.at), endsAt: new Date(tick.at + 60000) });
      }
      cache.set(key, ranges);
      return ranges;
    },
  };
}
