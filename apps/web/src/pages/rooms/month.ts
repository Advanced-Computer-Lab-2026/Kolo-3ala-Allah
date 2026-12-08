import type { RoomReservation } from "../../shared/api/rooms";
import { cairoDate, shiftDate } from "./time";

export const calendarDateLabel = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
export const monthLabel = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
export function monthBounds(date: string) {
  const first = `${date.slice(0, 7)}-01`;
  const next = new Date(`${first}T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { first, last: shiftDate(next.toISOString().slice(0, 10), -1) };
}
export function moveMonth(date: string, delta: number) {
  const next = new Date(`${date.slice(0, 7)}-01T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + delta);
  const first = next.toISOString().slice(0, 10);
  return `${first.slice(0, 7)}-${String(Math.min(Number(date.slice(-2)), Number(monthBounds(first).last.slice(-2)))).padStart(2, "0")}`;
}
export function monthCells(date: string) {
  const { first, last } = monthBounds(date);
  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 1) % 7;
  return Array.from({ length: Math.ceil((offset + Number(last.slice(-2))) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day < 1 || day > Number(last.slice(-2)) ? null : shiftDate(first, day - 1);
  });
}
export function reservationsOnDate<T extends RoomReservation>(records: readonly T[], date: string) {
  return records
    .filter(
      (record) =>
        cairoDate(Date.parse(record.startsAt)) <= date &&
        cairoDate(Date.parse(record.endsAt) - 1) >= date,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
