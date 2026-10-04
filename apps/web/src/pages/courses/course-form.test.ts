import { describe, expect, it } from "vitest";
import {
  canCreateCourses,
  createCourseErrorMessage,
  toCreateCourseBody,
  type CourseFormValues,
} from "./course-form";

const validValues: CourseFormValues = {
  code: "CSEN 102",
  name: "Introduction to Computer Science",
  creditHours: "6",
  courseType: "core",
  faculty: "MET",
  majors: ["CS", "DMET"],
  recommendedSemesters: [1],
  offeringSeasons: ["winter"],
  prerequisites: [],
  lectureSessions: "1",
  tutorialSessions: "1",
  labSessions: "1",
};

describe("canCreateCourses", () => {
  it("permits only administrators", () => {
    expect(canCreateCourses("administrator")).toBe(true);
    expect(canCreateCourses("coordinator")).toBe(false);
    expect(canCreateCourses("advisor")).toBe(false);
    expect(canCreateCourses("normal-student")).toBe(false);
    expect(canCreateCourses("advising-student")).toBe(false);
    expect(canCreateCourses(undefined)).toBe(false);
  });
});

describe("toCreateCourseBody", () => {
  it("converts valid form values to CreateCourseBody", () => {
    const result = toCreateCourseBody(validValues);
    expect("body" in result).toBe(true);
    if ("body" in result) {
      expect(result.body.code).toBe("CSEN 102");
      expect(result.body.name).toBe("Introduction to Computer Science");
      expect(result.body.creditHours).toBe(6);
      expect(result.body.courseType).toBe("core");
      expect(result.body.faculty).toBe("MET");
      expect(result.body.majors).toEqual(["CS", "DMET"]);
      expect(result.body.recommendedSemesters).toEqual([1]);
      expect(result.body.offeringSeasons).toEqual(["winter"]);
      expect(result.body.prerequisites).toEqual([]);
      expect(result.body.requiredSessions).toEqual({ lecture: 1, tutorial: 1, lab: 1 });
    }
  });

  it("handles electives with multiple semesters and prerequisites", () => {
    const result = toCreateCourseBody({
      ...validValues,
      code: "CSEN 901",
      name: "Computer Vision",
      courseType: "elective",
      recommendedSemesters: [9, 10],
      offeringSeasons: ["winter", "spring"],
      prerequisites: ["CSEN 102", "MATH 103"],
    });
    expect("body" in result).toBe(true);
    if ("body" in result) {
      expect(result.body.courseType).toBe("elective");
      expect(result.body.recommendedSemesters).toEqual([9, 10]);
      expect(result.body.offeringSeasons).toEqual(["winter", "spring"]);
      expect(result.body.prerequisites).toEqual(["CSEN 102", "MATH 103"]);
    }
  });

  it("rejects empty code", () => {
    const result = toCreateCourseBody({ ...validValues, code: "   " });
    expect(result).toEqual({ error: "Course code is required." });
  });

  it("rejects empty name", () => {
    const result = toCreateCourseBody({ ...validValues, name: "   " });
    expect(result).toEqual({ error: "Course name is required." });
  });

  it("rejects invalid credit hours", () => {
    expect(toCreateCourseBody({ ...validValues, creditHours: "-1" })).toEqual({
      error: "Credit hours must be a non-negative number.",
    });
    expect(toCreateCourseBody({ ...validValues, creditHours: "abc" })).toEqual({
      error: "Credit hours must be a non-negative number.",
    });
  });

  it("rejects empty majors", () => {
    expect(toCreateCourseBody({ ...validValues, majors: [] })).toEqual({
      error: "Select at least one major.",
    });
  });

  it("rejects empty recommended semesters", () => {
    expect(toCreateCourseBody({ ...validValues, recommendedSemesters: [] })).toEqual({
      error: "Select at least one recommended semester.",
    });
  });

  it("rejects empty offering seasons", () => {
    expect(toCreateCourseBody({ ...validValues, offeringSeasons: [] })).toEqual({
      error: "Select at least one offering season.",
    });
  });
});

describe("createCourseErrorMessage", () => {
  it("provides specific message for 403", () => {
    expect(createCourseErrorMessage(403)).toBe(
      "Only administrators can create courses in the course catalogue.",
    );
  });

  it("provides specific message for 409", () => {
    expect(createCourseErrorMessage(409, "A course with code CSEN 102 already exists.")).toBe(
      "A course with code CSEN 102 already exists.",
    );
  });
});
