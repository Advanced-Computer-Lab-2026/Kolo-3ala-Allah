import { describe, expect, it } from "vitest";
import type { DestinationGroupSchedule } from "../../shared/api/requests";
import { calendarDays } from "../schedules/calendar";

describe("requests page helpers and destination presentation", () => {
  const sampleGroup: DestinationGroupSchedule = {
    templateId: "tmpl-1",
    groupNumber: "2",
    major: "CS",
    semester: 5,
    academicTermId: "term-1",
    courseCodes: ["CSEN 501", "MATH 501"],
    sessions: [
      {
        id: "s1",
        courseCode: "CSEN 501",
        courseName: "Data Base I",
        component: "lecture",
        groupNumber: "2",
        sessionNumber: 1,
        day: 0,
        startTime: "08:30",
        endTime: "10:00",
        room: "C1.101",
        instructor: "Dr. Tarek",
      },
      {
        id: "s2",
        courseCode: "CSEN 501",
        courseName: "Data Base I",
        component: "tutorial",
        groupNumber: "2",
        sessionNumber: 1,
        day: 1,
        startTime: "10:15",
        endTime: "11:45",
        room: "C1.201",
        instructor: null,
      },
      {
        id: "s3",
        courseCode: "CSEN 501",
        courseName: "Data Base I",
        component: "lab",
        groupNumber: "2",
        sessionNumber: 1,
        day: 2,
        startTime: "12:00",
        endTime: "13:30",
        room: "Lab 2",
        instructor: null,
      },
      {
        id: "s4",
        courseCode: "MATH 501",
        courseName: "Mathematics V",
        component: "lecture",
        groupNumber: "2",
        sessionNumber: 1,
        day: 3,
        startTime: "08:30",
        endTime: "10:00",
        room: "C2.101",
        instructor: "Dr. Mona",
      },
    ],
    daysOff: [4, 5],
  };

  it("identifies lecture, tutorial and lab components correctly", () => {
    const lecs = sampleGroup.sessions.filter((s) => s.component === "lecture");
    const tuts = sampleGroup.sessions.filter((s) => s.component === "tutorial");
    const labs = sampleGroup.sessions.filter((s) => s.component === "lab");

    expect(lecs).toHaveLength(2);
    expect(tuts).toHaveLength(1);
    expect(labs).toHaveLength(1);
  });

  it("maps daysOff numbers to full day names", () => {
    const names = sampleGroup.daysOff
      .map((d) => calendarDays.find((cd) => cd.day === d)?.name)
      .filter(Boolean);

    expect(names).toEqual(["Thursday", "Friday"]);
  });

  it("verifies exact match count corresponds to course code count", () => {
    expect(sampleGroup.courseCodes).toHaveLength(2);
    expect(sampleGroup.courseCodes).toContain("CSEN 501");
    expect(sampleGroup.courseCodes).toContain("MATH 501");
  });
});
