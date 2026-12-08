import { validDate } from "./time";
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
/** Return both UTC instants for repeated times, and none for a skipped Cairo time. */
export function cairoWallInstants(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !validDate(value.slice(0, 10))) return [];
  const wall = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wall)) return [];
  const result: string[] = [];
  for (let offset = -14 * 60; offset <= 14 * 60; offset += 15) {
    const instant = wall - offset * 60000,
      parts = formatter.formatToParts(instant);
    const get = (name: string) => parts.find((part) => part.type === name)!.value;
    if (`${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}` === value)
      result.push(new Date(instant).toISOString());
  }
  return result.sort();
}
export const weekDays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const roomLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);

export function distinctRoomLabels(room: { code: string; aliases: string[] }) {
  const seen = new Set<string>();
  return [room.code, ...room.aliases]
    .map((label) => label.trim())
    .filter((label) => {
      const key = label.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
