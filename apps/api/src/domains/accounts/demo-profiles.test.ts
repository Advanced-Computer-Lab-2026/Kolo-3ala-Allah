import { describe, expect, it } from "vitest";
import { demoUsers } from "../../infrastructure/demo-fixtures.js";
import { curriculumFixtures } from "../courses/curriculum-fixtures.js";
import { demoElectiveFixtures } from "../courses/demo-courses.js";
import {
  buildDemoCompletedCourses,
  demoCsRemaining10,
  demoDmetRemaining10,
} from "./demo-profiles.js";

const allCourses = [...curriculumFixtures, ...demoElectiveFixtures];

const visibleScheduleKeys = new Set([
  "advising-student",
  "advising-student-2",
  "advising-student-7",
  "advising-student-9",
  "advising-student-10",
  "advising-student-11",
  "advising-student-14",
]);

describe("demo advising student profiles remaining courses", () => {
  const advisingStudents = demoUsers.filter((u) => u.role === "advising-student");

  it("provisions advising students fixtures", () => {
    expect(advisingStudents.length).toBeGreaterThan(0);
  });

  it.each(advisingStudents.map((fixture) => [fixture.key]))(
    "%s has exactly 10 remaining courses",
    (key) => {
      const index = key === "advising-student" ? 1 : Number(key.split("-").at(-1));
      const major: "CS" | "DMET" =
        key === "advising-student-13" ? "CS" : index % 2 === 0 ? "CS" : "DMET";
      const standing: "good-academic-standing" | "probation" =
        key === "advising-student-13"
          ? "good-academic-standing"
          : index % 3 === 1
            ? "probation"
            : "good-academic-standing";

      const majorCourse = major === "DMET" ? "DMET 502" : "CSEN 502";
      const rawScheduleCourses = visibleScheduleKeys.has(key)
        ? standing === "good-academic-standing"
          ? ["MATH 501", "DMET 501", "CSEN 501", "CSEN 503", "CSEN 605", majorCourse]
          : ["MATH 501", "DMET 501", "CSEN 501", majorCourse]
        : [];

      const completed = buildDemoCompletedCourses(key, major, standing);
      const completedMap = new Map(completed.map((c) => [c.courseCode, c.grade]));

      // Current courses exclude any already completed course (e.g. MATH 501 for advising-student)
      const currentCodes = rawScheduleCourses.filter((code) => !completedMap.has(code));

      const excluded = new Set([...completedMap.keys(), ...currentCodes]);

      const remainingCourses = allCourses.filter(
        (c) => c.majors.includes(major) && !excluded.has(c.code),
      );

      expect(remainingCourses).toHaveLength(10);

      const targetRemaining = major === "CS" ? demoCsRemaining10 : demoDmetRemaining10;
      expect(remainingCourses.map((c) => c.code).sort()).toEqual([...targetRemaining].sort());
    },
  );

  it("ensures CSEN 603 is among Dina Hossam's (advising-student-10) remaining courses for exit-exam", () => {
    const completed = buildDemoCompletedCourses("advising-student-10", "CS", "probation");
    expect(completed.some((c) => c.courseCode === "CSEN 603")).toBe(false);
    expect(demoCsRemaining10).toContain("CSEN 603");
  });

  it("preserves MATH 501 and CSEN 601 in advising-student completed courses", () => {
    const completed = buildDemoCompletedCourses("advising-student", "DMET", "probation");
    expect(completed).toEqual(
      expect.arrayContaining([
        { courseCode: "CSEN 601", grade: "B" },
        { courseCode: "MATH 501", grade: "C" },
      ]),
    );
  });
});
