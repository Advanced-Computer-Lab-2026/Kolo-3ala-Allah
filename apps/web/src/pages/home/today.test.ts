import { describe, expect, it } from "vitest";
import type { CalendarSession } from "../../shared/api/schedules";
import { sessionsForToday } from "./today";

function session(id: string, day: number, startTime: string): CalendarSession {
  return {
    id,
    day,
    startTime,
    endTime: "18:00",
    courseCode: "CSEN 501",
    courseName: "Data Base I",
    component: "lab",
    groupNumber: "1",
    sessionNumber: 1,
    room: "Lab 1",
    instructor: null,
  };
}

describe("today’s schedule in Cairo", () => {
  it("switches to Saturday at Cairo midnight while UTC is still Friday", () => {
    const sessions = [
      session("fri", 5, "09:00"),
      session("sat-late", 6, "12:00"),
      session("sat-early", 6, "08:30"),
    ];
    expect(sessionsForToday(sessions, new Date("2026-10-02T20:59:59Z")).map((s) => s.id)).toEqual([
      "fri",
    ]);
    expect(sessionsForToday(sessions, new Date("2026-10-02T21:00:00Z")).map((s) => s.id)).toEqual([
      "sat-early",
      "sat-late",
    ]);
    expect(sessions.map((s) => s.id)).toEqual(["fri", "sat-late", "sat-early"]);
  });
  it("uses the winter Cairo offset and returns no sessions on a free day", () => {
    const sessions = [session("sat", 6, "08:30")];
    expect(sessionsForToday(sessions, new Date("2026-12-04T21:30:00Z"))).toEqual([]);
    expect(sessionsForToday(sessions, new Date("2026-12-04T22:00:00Z")).map((s) => s.id)).toEqual([
      "sat",
    ]);
  });
});
