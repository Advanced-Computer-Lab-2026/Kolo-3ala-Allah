export type WeeklyInterval = { day: number; startTime: string; endTime: string };
const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const fromMinutes = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

/** Free weekly windows within the university's default 08:00–18:00 day. */
export function deriveWeeklyFreeTime(occupied: readonly WeeklyInterval[]): WeeklyInterval[] {
  const result: WeeklyInterval[] = [];
  for (let day = 0; day < 7; day++) {
    const blocks = occupied
      .filter((interval) => interval.day === day)
      .map((interval) => ({
        start: Math.max(480, toMinutes(interval.startTime)),
        end: Math.min(1080, toMinutes(interval.endTime)),
      }))
      .filter((interval) => interval.start < interval.end)
      .sort((a, b) => a.start - b.start);
    let cursor = 480;
    for (const block of blocks) {
      if (block.start > cursor)
        result.push({ day, startTime: fromMinutes(cursor), endTime: fromMinutes(block.start) });
      cursor = Math.max(cursor, block.end);
    }
    if (cursor < 1080) result.push({ day, startTime: fromMinutes(cursor), endTime: "18:00" });
  }
  return result;
}

export function weeklyIntervalLabel(interval: WeeklyInterval) {
  return `${dayNames[interval.day]} ${interval.startTime}–${interval.endTime}`;
}
