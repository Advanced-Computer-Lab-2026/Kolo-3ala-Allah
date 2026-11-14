import { expect, it } from "vitest";
import {
  calculateCreditHourAllowance,
  calculateAcademicStanding,
  calculateBachelorProjectEligibility,
} from "./academic-policy.js";
import { curriculumFixtures } from "../courses/curriculum-fixtures.js";

it.each([
  [3, 34, 26],
  [4, 34, 26],
  [5, 30, 23],
  [6, 30, 23],
  [7, 28, 21],
  [8, 24, 18],
  [10, 24, 18],
])(
  "calculates semester %i allowances and rounds probation hours up",
  (semester, standard, reduced) => {
    expect(calculateCreditHourAllowance(semester, "good-academic-standing")).toEqual({
      standardHours: standard,
      allowedHours: standard,
      reductionPercent: 0,
    });
    expect(calculateCreditHourAllowance(semester, "probation")).toEqual({
      standardHours: standard,
      allowedHours: reduced,
      reductionPercent: 25,
    });
  },
);

it.each([null, undefined, 0, 1, 2, -1, 3.5])(
  "does not invent an allowance for semester %s",
  (semester) => {
    expect(calculateCreditHourAllowance(semester, "probation")).toBeNull();
  },
);

it("requires recorded academic standing", () => {
  expect(calculateCreditHourAllowance(5, null)).toBeNull();
});

it.each([
  [2.0, "good-academic-standing"],
  [3.69, "good-academic-standing"],
  [3.7, "probation"],
  [4.0, "probation"],
] as const)("calculates academic standing for GPA %s", (gpa, expected) => {
  expect(calculateAcademicStanding(gpa)).toBe(expected);
});

it("returns null when GPA is unavailable", () => {
  expect(calculateAcademicStanding(null)).toBeNull();
  expect(calculateAcademicStanding(undefined)).toBeNull();
});

it("returns null for unsupported or missing majors", () => {
  expect(calculateBachelorProjectEligibility(null, [])).toBeNull();
  expect(calculateBachelorProjectEligibility("Unknown", [])).toBeNull();
});

it.each(["CS", "DMET"])("allows %s students who completed all required courses", (major) => {
  const completedCourses = curriculumFixtures
    .filter(
      (course) =>
        course.majors.includes(major) &&
        course.recommendedSemesters.some((semester) => semester <= 6),
    )
    .map((course) => ({
      courseCode: course.code,
      grade: "A",
    }));

  for (const code of ["AS 102", "RPW 401"]) {
    if (!completedCourses.some((course) => course.courseCode === code)) {
      completedCourses.push({ courseCode: code, grade: "A" });
    }
  }

  expect(calculateBachelorProjectEligibility(major, completedCourses)?.eligible).toBe(true);
});

it("rejects students with missing required courses", () => {
  const result = calculateBachelorProjectEligibility("CS", []);

  expect(result?.eligible).toBe(false);
  expect(result?.missingCourses.length).toBeGreaterThan(0);
  expect(result?.englishComplete).toBe(false);
});

it.each([
  [1, true],
  [2, true],
  [3, false],
])(
  "checks bachelor project eligibility with %i failed courses",
  (failedCount, expectedEligibility) => {
    const completedCourses = curriculumFixtures
      .filter(
        (course) =>
          course.majors.includes("CS") &&
          course.recommendedSemesters.some((semester) => semester <= 6),
      )
      .map((course) => ({
        courseCode: course.code,
        grade: "A",
      }));

    for (const code of ["AS 102", "RPW 401"]) {
      if (!completedCourses.some((course) => course.courseCode === code)) {
        completedCourses.push({ courseCode: code, grade: "A" });
      }
    }

    const failedCourses = completedCourses.filter(
      (course) => course.courseCode !== "AS 102" && course.courseCode !== "RPW 401",
    );

    expect(failedCourses.length).toBeGreaterThanOrEqual(failedCount);

    for (const course of failedCourses.slice(0, failedCount)) {
      course.grade = "F";
    }

    const result = calculateBachelorProjectEligibility("CS", completedCourses);

    expect(result?.eligible).toBe(expectedEligibility);
    expect(result?.failedCourses).toHaveLength(failedCount);
  },
);

it.each(["AS 102", "RPW 401"])("rejects students who failed %s", (failedCode) => {
  const completedCourses = curriculumFixtures
    .filter(
      (course) =>
        course.majors.includes("CS") &&
        course.recommendedSemesters.some((semester) => semester <= 6),
    )
    .map((course) => ({
      courseCode: course.code,
      grade: "A",
    }));

  for (const code of ["AS 102", "RPW 401"]) {
    if (!completedCourses.some((course) => course.courseCode === code)) {
      completedCourses.push({ courseCode: code, grade: "A" });
    }
  }

  const failedCourse = completedCourses.find((course) => course.courseCode === failedCode);

  if (!failedCourse) throw new Error("English course not found");

  failedCourse.grade = "F";

  const result = calculateBachelorProjectEligibility("CS", completedCourses);

  expect(result?.eligible).toBe(false);
  expect(result?.englishComplete).toBe(false);
});

it.each(["AS 102", "RPW 401"])("rejects students missing %s", (missingCode) => {
  const completedCourses = curriculumFixtures
    .filter(
      (course) =>
        course.majors.includes("CS") &&
        course.recommendedSemesters.some((semester) => semester <= 6),
    )
    .map((course) => ({
      courseCode: course.code,
      grade: "A",
    }));

  for (const code of ["AS 102", "RPW 401"]) {
    if (!completedCourses.some((course) => course.courseCode === code)) {
      completedCourses.push({ courseCode: code, grade: "A" });
    }
  }

  const coursesWithoutEnglish = completedCourses.filter(
    (course) => course.courseCode !== missingCode,
  );

  const result = calculateBachelorProjectEligibility("CS", coursesWithoutEnglish);

  expect(result?.eligible).toBe(false);
  expect(result?.englishComplete).toBe(false);
});
