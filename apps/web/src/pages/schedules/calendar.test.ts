import { describe, expect, it } from "vitest";
import {
  calendarDays,
  calendarRows,
  sessionRowSpan,
  sessionLanes,
  timeToMinutes,
} from "./calendar";
import type { CalendarSession } from "../../shared/api/schedules";

function session(id: string, startTime: string, endTime: string): CalendarSession {
  return {
    id,
    startTime,
    endTime,
    courseCode: "CSEN 501",
    courseName: "Data Base I",
    component: "lab",
    day: 0,
    groupNumber: "1",
    sessionNumber: 1,
    room: "Lab 1",
    instructor: null,
  };
}
describe("calendar geometry", () => {
  it("includes all seven days in the university's Saturday-first week", () => {
    expect(calendarDays.map((d) => d.day)).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });
  it("preserves arbitrary wall times rather than assuming fixed lecture periods", () => {
    expect(timeToMinutes("10:17")).toBe(617);
    expect(calendarRows([session("a", "07:45", "18:15")])).toEqual([
      { start: 465, end: 1095, height: 945 },
    ]);
  });
  it("starts the first slot at its actual time and spans shared rows across overlaps", () => {
    const first = session("first", "08:30", "10:30");
    const overlap = session("overlap", "09:15", "11:00");
    const next = session("next", "10:45", "12:45");
    const rows = calendarRows([next, first, overlap]);
    expect(rows.map((row) => [row.start, row.end])).toEqual([
      [510, 555],
      [555, 630],
      [630, 645],
      [645, 660],
      [660, 765],
    ]);
    expect(sessionRowSpan(first, rows)).toBe("1 / 3");
    expect(sessionRowSpan(overlap, rows)).toBe("2 / 5");
    expect(sessionRowSpan(next, rows)).toBe("4 / 6");
    expect(rows[2]?.height).toBe(48);
  });
  it("gives clashing drafts separate lanes and reuses a lane at exact boundaries", () => {
    const result = sessionLanes([
      session("b", "09:30", "11:00"),
      session("c", "10:30", "12:30"),
      session("a", "08:30", "10:30"),
    ]);
    expect(result.laneCount).toBe(2);
    expect(result.items.map((i) => [i.session.id, i.lane])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 0],
    ]);
  });
});
