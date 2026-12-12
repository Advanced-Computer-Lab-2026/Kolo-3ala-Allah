import { useEffect, useState } from "react";
import type { AvailableRoom, RoomReservation } from "../../shared/api/rooms";

const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const clockOptions = {
  timeZone: "Africa/Cairo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
} satisfies Intl.DateTimeFormatOptions;
const clock = new Intl.DateTimeFormat("en-GB", clockOptions);
const clockWithOffset = new Intl.DateTimeFormat("en-GB", {
  ...clockOptions,
  timeZoneName: "shortOffset",
});
const calendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
function parts(instant: number) {
  const items = dateParts.formatToParts(new Date(instant));
  const get = (key: string) => items.find((part) => part.type === key)!.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minute: Number(get("hour")) * 60 + Number(get("minute")),
  };
}
export const cairoDate = (instant: number) => parts(instant).date;
export const roomTime = (instant: string) => clock.format(new Date(instant));
export const roomTimeWithOffset = (instant: string) => clockWithOffset.format(new Date(instant));
/** Keep repeated wall times distinguishable when Cairo's clocks turn back. */
export function roomSlotTime(instant: string) {
  const time = Date.parse(instant);
  const { date, minute } = parts(time);
  return [-3_600_000, 3_600_000].some((difference) => {
    const neighbor = parts(time + difference);
    return neighbor.date === date && neighbor.minute === minute;
  })
    ? roomTimeWithOffset(instant)
    : roomTime(instant);
}
export const roomDate = (instant: string) => calendar.format(new Date(instant));

export function roomDateTimeRange(startsAt: string, endsAt: string) {
  const sameDay = cairoDate(Date.parse(startsAt)) === cairoDate(Date.parse(endsAt));
  return `${roomDate(startsAt)} · ${roomSlotTime(startsAt)}–${sameDay ? "" : `${roomDate(endsAt)} · `}${roomSlotTime(endsAt)}`;
}
export function shiftDate(date: string, days: number) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
export function validDate(date: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(`${date}T12:00:00Z`)) &&
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date
  );
}
export function durationLabel(minutes: number) {
  return minutes < 60
    ? `${minutes} minutes`
    : `${Math.floor(minutes / 60)} ${minutes < 120 ? "hour" : "hours"}${minutes % 60 ? ` ${minutes % 60} minutes` : ""}`;
}
/** Absolute start values distinguish repeated Cairo times; local minute grids respect policy. */
export function roomStartOptions(
  intervals: AvailableRoom["intervals"],
  duration: number,
  increment: number,
  now: number,
) {
  const options: string[] = [];
  for (const interval of intervals) {
    const end = Date.parse(interval.endsAt);
    for (
      let start = Math.ceil(Math.max(Date.parse(interval.startsAt), now + 1) / 60000) * 60000;
      start + duration * 60000 <= end;
      start += 60000
    ) {
      const stop = start + duration * 60000,
        first = parts(start),
        last = parts(stop);
      if (
        first.date === last.date &&
        first.minute % increment === 0 &&
        last.minute % increment === 0
      )
        options.push(new Date(start).toISOString());
    }
  }
  return [...new Set(options)];
}
export function reservationStatus(reservation: RoomReservation, now: number) {
  if (reservation.status === "cancelled") return "Cancelled";
  if (reservation.status === "completed" || Date.parse(reservation.endsAt) <= now)
    return "Completed";
  return Date.parse(reservation.startsAt) <= now ? "In progress" : "Confirmed";
}
export function canCancelReservation(reservation: RoomReservation, now: number) {
  return reservation.status === "confirmed" && Date.parse(reservation.startsAt) > now;
}
export function useRoomNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
