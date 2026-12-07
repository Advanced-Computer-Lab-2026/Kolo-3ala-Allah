import { describe, expect, it } from "vitest";
import { freeRoomIntervals } from "./availability-service.js";
import { roomAvailabilityQuerySchema } from "./availability-contract.js";

const range = (start: string, end: string) => ({
  startsAt: new Date(`2026-12-06T${start}:00Z`),
  endsAt: new Date(`2026-12-06T${end}:00Z`),
});
describe("availability interval subtraction", () => {
  it("merges overlapping occupancy and keeps half-open boundaries usable", () => {
    expect(
      freeRoomIntervals(
        [range("09:00", "17:00")],
        [
          range("10:00", "11:00"),
          range("10:30", "12:00"),
          range("12:00", "13:00"),
          range("08:00", "09:00"),
          range("17:00", "18:00"),
        ],
        60,
      ),
    ).toEqual([range("09:00", "10:00"), range("13:00", "17:00")]);
  });
  it("clips occupancy at openings, preserves lunch closures and filters short gaps", () => {
    expect(
      freeRoomIntervals(
        [range("09:00", "12:00"), range("13:00", "17:00")],
        [range("08:00", "09:45"), range("11:30", "14:00"), range("16:00", "18:00")],
        120,
      ),
    ).toEqual([range("14:00", "16:00")]);
  });
  it("joins adjacent openings so they can fit a longer booking without changing inputs", () => {
    const open = [range("09:00", "10:00"), range("10:00", "11:00")];
    expect(freeRoomIntervals(open, [], 120)).toEqual([range("09:00", "11:00")]);
    expect(open[0]!.endsAt.toISOString()).toBe("2026-12-06T10:00:00.000Z");
  });
  it("returns no interval when fully blocked or closed", () => {
    expect(freeRoomIntervals([range("09:00", "17:00")], [range("08:00", "18:00")], 30)).toEqual([]);
    expect(freeRoomIntervals([], [], 30)).toEqual([]);
  });
});
describe("availability search validation", () => {
  it("supports defaults, one facility and repeated facility parameters", () => {
    expect(roomAvailabilityQuerySchema.parse({ date: "2026-12-06" })).toEqual({
      date: "2026-12-06",
      durationMinutes: 30,
      attendance: 1,
      facilities: [],
      limit: 50,
      offset: 0,
    });
    expect(
      roomAvailabilityQuerySchema.parse({ date: "2028-02-29", facilities: " Whiteboard " })
        .facilities,
    ).toBe("Whiteboard");
    expect(
      roomAvailabilityQuerySchema.parse({
        date: "2026-12-06",
        facilities: ["Whiteboard", "Projector"],
      }).facilities,
    ).toHaveLength(2);
  });
  it.each([
    { date: "2026-02-29" },
    { date: "2026-12-32" },
    { date: "1999-12-31" },
    { durationMinutes: "1.5" },
    { attendance: "0" },
    { facilities: " " },
    { limit: "101" },
    { offset: "-1" },
    { organizerId: "other-student" },
  ])("rejects invalid or unexpected search parameters (%j)", (overrides) => {
    expect(
      roomAvailabilityQuerySchema.safeParse({ date: "2026-12-06", ...overrides }).success,
    ).toBe(false);
  });
});
