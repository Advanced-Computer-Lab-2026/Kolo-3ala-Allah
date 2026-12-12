import { describe, expect, it } from "vitest";
import {
  canCancelReservation,
  cairoDate,
  reservationStatus,
  roomStartOptions,
  roomSlotTime,
  roomTime,
  shiftDate,
  validDate,
} from "./time";
import type { RoomReservation } from "../../shared/api/rooms";

const interval = (startsAt: string, endsAt: string) => [{ startsAt, endsAt }];
describe("Cairo reservation times", () => {
  it("uses Cairo dates rather than the browser date for advance booking limits", () => {
    expect(cairoDate(Date.parse("2026-12-08T23:00:00Z"))).toBe("2026-12-09");
    expect(shiftDate("2026-12-25", 14)).toBe("2027-01-08");
    expect(validDate("2026-02-29")).toBe(false);
  });
  it("uses configured grids, excludes passed starts and fits the entire duration", () => {
    expect(
      roomStartOptions(
        interval("2026-12-09T08:07:00Z", "2026-12-09T09:00:00Z"),
        30,
        15,
        Date.parse("2026-12-09T08:15:00Z"),
      ),
    ).toEqual(["2026-12-09T08:30:00.000Z"]);
  });
  it("does not bridge unavailable gaps or allow overnight bookings", () => {
    expect(
      roomStartOptions(
        [
          ...interval("2026-12-09T08:00:00Z", "2026-12-09T08:30:00Z"),
          ...interval("2026-12-09T09:00:00Z", "2026-12-09T09:30:00Z"),
        ],
        60,
        30,
        0,
      ),
    ).toEqual([]);
    expect(
      roomStartOptions(interval("2026-12-09T21:30:00Z", "2026-12-09T22:30:00Z"), 60, 30, 0),
    ).toEqual([]);
  });
  it("skips the missing spring hour while preserving elapsed duration", () => {
    const starts = roomStartOptions(
      interval("2026-04-23T22:00:00Z", "2026-04-23T23:30:00Z"),
      30,
      30,
      0,
    );
    expect(starts).toHaveLength(3);
    expect(roomSlotTime(starts[0]!)).toBe("01:00");
  });
  it("keeps repeated autumn times distinct with explicit offsets", () => {
    const starts = roomStartOptions(
      interval("2026-10-29T20:00:00Z", "2026-10-29T22:00:00Z"),
      30,
      30,
      0,
    );
    expect(starts).toContain("2026-10-29T20:00:00.000Z");
    expect(starts).toContain("2026-10-29T21:00:00.000Z");
    expect(roomTime("2026-10-29T20:00:00Z")).toBe("23:00");
    expect(roomSlotTime("2026-10-29T20:00:00Z")).toBe("23:00 GMT+3");
    expect(roomSlotTime("2026-10-29T21:00:00Z")).toBe("23:00 GMT+2");
    expect(new Set(starts).size).toBe(starts.length);
  });
  it("derives completion and cancellation eligibility without a background job", () => {
    const record = {
      startsAt: "2026-12-09T10:00:00Z",
      endsAt: "2026-12-09T11:00:00Z",
      status: "confirmed",
    } as RoomReservation;
    const before = Date.parse("2026-12-09T09:00:00Z");
    expect(canCancelReservation(record, before)).toBe(true);
    expect(reservationStatus(record, Date.parse(record.startsAt))).toBe("In progress");
    expect(canCancelReservation(record, Date.parse(record.startsAt))).toBe(false);
    expect(reservationStatus(record, Date.parse(record.endsAt))).toBe("Completed");
    expect(reservationStatus({ ...record, status: "cancelled" }, before)).toBe("Cancelled");
  });
});
