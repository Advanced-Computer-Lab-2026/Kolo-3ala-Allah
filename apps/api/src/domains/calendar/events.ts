import { createHash } from "node:crypto";
import type { ProcessedSchedule } from "../schedules/calendar-contract.js";
import type { ManagedEvent } from "../../integrations/google-calendar.js";

const zone = "Africa/Cairo";
const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
function dateOnly(date: Date) {
  const parts = dateFormat.formatToParts(date);
  return ["year", "month", "day"]
    .map((name) => parts.find((p) => p.type === name)!.value)
    .join("-");
}
// Convert a Cairo wall time to an instant, including the term's DST offset.
export function cairoInstant(date: string, time: string) {
  const wall = Date.parse(`${date}T${time}:00Z`);
  let instant = wall;
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  for (let i = 0; i < 3; i++) {
    const parts = format.formatToParts(new Date(instant));
    const get = (name: string) => parts.find((p) => p.type === name)!.value;
    const observed = Date.parse(
      `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}Z`,
    );
    instant += wall - observed;
  }
  return new Date(instant);
}
export function buildEvents(
  processed: ProcessedSchedule,
  term: { teachingStartsAt: Date; teachingEndsAt: Date },
): ManagedEvent[] {
  const start = term.teachingStartsAt;
  const end = term.teachingEndsAt;
  if (!(start < end)) throw new Error("Invalid teaching period.");
  const until = end
    .toISOString()
    .replaceAll(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  return processed.schedule.sessions.flatMap((slot) => {
    const date = new Date(`${dateOnly(start)}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + ((slot.day - date.getUTCDay() + 7) % 7));
    if (cairoInstant(date.toISOString().slice(0, 10), slot.startTime) < start)
      date.setUTCDate(date.getUTCDate() + 7);
    const firstDate = date.toISOString().slice(0, 10);
    if (cairoInstant(firstDate, slot.startTime) > end) return [];
    const id = createHash("sha256")
      .update(`${processed.student.id}:${processed.schedule.term.id}:${slot.id}`)
      .digest("hex");
    return [
      {
        id,
        status: "confirmed",
        summary: `${slot.courseCode} · ${slot.courseName} · ${slot.component}`,
        description: `${slot.component} · Group ${slot.groupNumber}${slot.instructor ? `\nInstructor: ${slot.instructor}` : ""}`,
        location: slot.room,
        start: {
          dateTime: `${firstDate}T${slot.startTime}:00`,
          timeZone: zone,
        },
        end: { dateTime: `${firstDate}T${slot.endTime}:00`, timeZone: zone },
        recurrence: [`RRULE:FREQ=WEEKLY;UNTIL=${until}`],
        extendedProperties: { private: { managedBy: "chronos" } },
      },
    ];
  });
}
