import { describe, expect, it } from "vitest";
import { deriveWeeklyFreeTime } from "./weekly-availability.js";

describe("schedule-derived weekly free time", () => {
  it("subtracts multiple and overlapping lessons within 08:00–18:00", () => {
    expect(
      deriveWeeklyFreeTime([
        { day: 6, startTime: "10:45", endTime: "12:45" },
        { day: 6, startTime: "11:30", endTime: "13:00" },
      ]),
    ).toEqual([
      { day: 0, startTime: "08:00", endTime: "18:00" },
      { day: 1, startTime: "08:00", endTime: "18:00" },
      { day: 2, startTime: "08:00", endTime: "18:00" },
      { day: 3, startTime: "08:00", endTime: "18:00" },
      { day: 4, startTime: "08:00", endTime: "18:00" },
      { day: 5, startTime: "08:00", endTime: "18:00" },
      { day: 6, startTime: "08:00", endTime: "10:45" },
      { day: 6, startTime: "13:00", endTime: "18:00" },
    ]);
  });

  it("clips lessons at the default day and reports no time for a fully occupied day", () => {
    expect(
      deriveWeeklyFreeTime([
        { day: 0, startTime: "07:00", endTime: "19:00" },
        { day: 1, startTime: "08:00", endTime: "18:00" },
      ]),
    ).toHaveLength(5);
    expect(deriveWeeklyFreeTime([{ day: 0, startTime: "07:00", endTime: "19:00" }])[0]).toEqual({
      day: 1,
      startTime: "08:00",
      endTime: "18:00",
    });
  });
});
