import type { CalendarSession } from "../../shared/api/schedules";

export const calendarDays = [
  { day: 6, name: "Saturday", short: "Sat" },
  { day: 0, name: "Sunday", short: "Sun" },
  { day: 1, name: "Monday", short: "Mon" },
  { day: 2, name: "Tuesday", short: "Tue" },
  { day: 3, name: "Wednesday", short: "Wed" },
  { day: 4, name: "Thursday", short: "Thu" },
  { day: 5, name: "Friday", short: "Fri" },
];

export function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours! * 60 + minutes!;
}

export function minuteLabel(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function calendarRows(sessions: readonly CalendarSession[]) {
  const boundaries = sessions.length
    ? [
        ...new Set(sessions.flatMap((s) => [timeToMinutes(s.startTime), timeToMinutes(s.endTime)])),
      ].sort((a, b) => a - b)
    : Array.from({ length: 10 }, (_, i) => (8 + i) * 60);
  return boundaries.slice(0, -1).map((start, i) => ({
    start,
    end: boundaries[i + 1]!,
    // A meeting contained in one short interval needs room for its compact tile.
    height: Math.max(
      sessions.some(
        (session) =>
          timeToMinutes(session.startTime) === start &&
          timeToMinutes(session.endTime) === boundaries[i + 1],
      )
        ? 104
        : 48,
      (boundaries[i + 1]! - start) * 1.5,
    ),
  }));
}

export function sessionRowSpan(session: CalendarSession, rows: ReturnType<typeof calendarRows>) {
  const first = rows.findIndex((row) => row.start === timeToMinutes(session.startTime));
  const last = rows.findIndex((row) => row.end === timeToMinutes(session.endTime));
  return `${first + 1} / ${last + 2}`;
}

// Staff may inspect clashing drafts. Give overlapping meetings separate lanes
// so one assignment never obscures another on the calendar.
export function sessionLanes(sessions: readonly CalendarSession[]) {
  const ends: number[] = [];
  const items = [...sessions]
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id))
    .map((session) => {
      const start = timeToMinutes(session.startTime);
      let lane = ends.findIndex((end) => end <= start);
      if (lane < 0) lane = ends.length;
      ends[lane] = timeToMinutes(session.endTime);
      return { session, lane };
    });
  return { items, laneCount: Math.max(1, ends.length) };
}
