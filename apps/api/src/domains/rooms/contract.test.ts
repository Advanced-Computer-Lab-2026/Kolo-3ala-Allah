import { describe, expect, it } from "vitest";
import {
  createRoomSchema,
  openingHoursSchema,
  updateRoomSchema,
  updateBookingPolicySchema,
  roomQuerySchema,
} from "./contract.js";

const room = { code: " C-204 ", building: " C ", capacity: 8 };
describe("room catalogue validation", () => {
  it("requires verified capacity and leaves missing optional metadata empty", () => {
    expect(createRoomSchema.parse(room)).toEqual({
      code: "C-204",
      building: "C",
      capacity: 8,
      facilities: [],
      aliases: [],
      openingHours: [],
      active: true,
    });
    expect(createRoomSchema.safeParse({ code: "C-204", building: "C" }).success).toBe(false);
  });
  it.each([0, -1, 1.5, 10001])("rejects invalid capacity %s", (capacity) => {
    expect(createRoomSchema.safeParse({ ...room, capacity }).success).toBe(false);
  });
  it("does not accept review, booking or internal index fields from creation or edits", () => {
    for (const key of ["bookable", "reviewedAt", "reviewedBy", "aliasKeys", "revision"])
      expect(createRoomSchema.safeParse({ ...room, [key]: true }).success).toBe(false);
    expect(updateRoomSchema.safeParse({ revision: 1, bookable: true }).success).toBe(false);
    expect(updateRoomSchema.safeParse({ revision: 1 }).success).toBe(false);
    expect(updateRoomSchema.safeParse({ capacity: 8 }).success).toBe(false);
  });
  it("allows adjacent hours and different days, but rejects overlaps, overnight and invalid clock values", () => {
    const hours = [
      { day: 0, startTime: "09:00", endTime: "10:00" },
      { day: 0, startTime: "10:00", endTime: "11:00" },
    ];
    expect(openingHoursSchema.safeParse(hours).success).toBe(true);
    expect(openingHoursSchema.safeParse([hours[0], { ...hours[0], day: 1 }]).success).toBe(true);
    for (const invalid of [
      [...hours, { day: 0, startTime: "09:30", endTime: "10:30" }],
      [{ day: 0, startTime: "23:00", endTime: "01:00" }],
      [{ day: 7, startTime: "09:00", endTime: "10:00" }],
      [{ day: 0, startTime: "24:00", endTime: "25:00" }],
      [{ day: 0, startTime: "10:00", endTime: "10:00" }],
    ])
      expect(openingHoursSchema.safeParse(invalid).success).toBe(false);
  });
  it("bounds pagination and rejects unexpected query keys", () => {
    expect(roomQuerySchema.parse({})).toEqual({ limit: 50, offset: 0, status: "active" });
    expect(roomQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ offset: "-1" }).success).toBe(false);
    expect(roomQuerySchema.safeParse({ bookable: "true" }).success).toBe(false);
  });
  it("validates policy relationships and limits", () => {
    const policy = {
      revision: 0,
      incrementMinutes: 30,
      maxDurationMinutes: 120,
      advanceDays: 14,
      maxUpcomingBookings: 3,
    };
    expect(updateBookingPolicySchema.safeParse(policy).success).toBe(true);
    for (const changes of [
      { maxDurationMinutes: 20 },
      { maxDurationMinutes: 100 },
      { advanceDays: 0 },
      { maxUpcomingBookings: 0 },
      { incrementMinutes: 0 },
      { revision: -1 },
    ])
      expect(updateBookingPolicySchema.safeParse({ ...policy, ...changes }).success).toBe(false);
  });
});
