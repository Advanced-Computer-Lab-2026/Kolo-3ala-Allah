import { useEffect, useState } from "react";
import type { CalendarSession } from "../../shared/api/schedules";

const cairoWeekday = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  weekday: "long",
});
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function sessionsForToday(sessions: readonly CalendarSession[], now: Date) {
  const day = weekdays.indexOf(cairoWeekday.format(now));
  return sessions
    .filter((session) => session.day === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id));
}

export function useToday() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
