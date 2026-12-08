import { describe, expect, it } from "vitest";
import { cairoDay } from "./cairo-time.js";

describe("room availability Cairo date timeline", () => {
  it("uses the actual winter and summer offsets", () => {
    expect(cairoDay("2026-12-06").wallRanges("09:00", "10:00")).toEqual([
      { startsAt: new Date("2026-12-06T07:00:00Z"), endsAt: new Date("2026-12-06T08:00:00Z") },
    ]);
    expect(cairoDay("2026-07-05").wallRanges("09:00", "10:00")).toEqual([
      { startsAt: new Date("2026-07-05T06:00:00Z"), endsAt: new Date("2026-07-05T07:00:00Z") },
    ]);
  });
  it("handles the 23-hour spring day without inventing a skipped midnight", () => {
    const day = cairoDay("2026-04-24");
    expect(day.startsAt.toISOString()).toBe("2026-04-23T22:00:00.000Z");
    expect(day.endsAt.getTime() - day.startsAt.getTime()).toBe(23 * 3600000);
    expect(day.day).toBe(5);
    expect(day.wallRanges("00:00", "01:00")).toEqual([]);
    expect(day.wallRanges("01:00", "02:00")).toEqual([
      { startsAt: new Date("2026-04-23T22:00:00Z"), endsAt: new Date("2026-04-23T23:00:00Z") },
    ]);
  });
  it("preserves both occurrences of the repeated fall hour as distinct UTC ranges", () => {
    const day = cairoDay("2026-10-29");
    expect(day.endsAt.getTime() - day.startsAt.getTime()).toBe(25 * 3600000);
    expect(day.wallRanges("23:00", "23:30")).toEqual([
      { startsAt: new Date("2026-10-29T20:00:00Z"), endsAt: new Date("2026-10-29T20:30:00Z") },
      { startsAt: new Date("2026-10-29T21:00:00Z"), endsAt: new Date("2026-10-29T21:30:00Z") },
    ]);
  });
  it.each(["2026-02-29", "2026-13-01", "bad-date", "1999-12-31", "2101-01-01"])(
    "rejects unsupported dates (%s)",
    (date) => {
      expect(() => cairoDay(date)).toThrow();
    },
  );
});
