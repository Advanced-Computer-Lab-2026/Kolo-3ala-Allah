import { afterEach, describe, expect, it, vi } from "vitest";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { findScheduleCourseCodeReference, getScheduleSummary } from "./service.js";

afterEach(() => vi.restoreAllMocks());

describe("current-term schedule summary", () => {
  it("looks up only the student's current term and derives status from its actions", async () => {
    const find = vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => ({
        actions: [
          { action: "draft", occurredAt: new Date("2026-09-29T12:00:00Z") },
          { action: "ready-for-student-review", occurredAt: new Date("2026-09-30T09:00:00Z") },
        ],
      }),
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);

    expect(await getScheduleSummary("student-1", "advising-student", "term-1")).toEqual({
      status: "ready-for-student-review",
      blockingStep: null,
      updatedAt: "2026-09-30T09:00:00.000Z",
    });
    expect(find).toHaveBeenCalledWith({ studentUserId: "student-1", academicTermId: "term-1" });
  });

  it.each(["normal-student", "advising-student"] as const)(
    "does not read another term when a %s has no current term",
    async (role) => {
      const find = vi.spyOn(ScheduleWorkflow, "findOne");
      expect(await getScheduleSummary("student-1", role, null)).toEqual({
        status: role === "normal-student" ? "not-assigned" : "not-started",
        blockingStep: null,
        updatedAt: null,
      });
      expect(find).not.toHaveBeenCalled();
    },
  );

  it("returns the initial status when the current term has no workflow", async () => {
    vi.spyOn(ScheduleWorkflow, "findOne").mockReturnValue({
      lean: async () => null,
    } as unknown as ReturnType<typeof ScheduleWorkflow.findOne>);
    expect(await getScheduleSummary("student-1", "normal-student", "term-1")).toEqual({
      status: "not-assigned",
      blockingStep: null,
      updatedAt: null,
    });
  });
});

describe("course-code references (REQ-20)", () => {
  function stubExists(matches: { templates?: string; students?: string }) {
    const answer = (filter: object, model: "templates" | "students") =>
      Promise.resolve(
        Object.keys(filter)[0] === matches[model] ? { _id: "reference" } : null,
      ) as never;
    const templates = vi
      .spyOn(StandardScheduleTemplate, "exists")
      .mockImplementation((filter) => answer(filter, "templates"));
    const students = vi
      .spyOn(StudentSchedule, "exists")
      .mockImplementation((filter) => answer(filter, "students"));
    return { templates, students };
  }

  it.each([
    [{ templates: "assignments.courseCode" }, "standard-schedule-template"],
    [{ students: "requiredCourseCodes" }, "student-schedule-required-courses"],
    [{ students: "assignments.courseCode" }, "student-schedule-assignments"],
  ] as const)("reports a code referenced by %o", async (matches, expected) => {
    stubExists(matches);
    expect(await findScheduleCourseCodeReference("CSEN 102")).toBe(expected);
  });

  it("queries only template and student schedule course-code fields", async () => {
    const { templates, students } = stubExists({});
    expect(await findScheduleCourseCodeReference("CSEN 102")).toBeNull();
    expect(templates).toHaveBeenCalledWith({ "assignments.courseCode": "CSEN 102" });
    expect(students).toHaveBeenCalledWith({ requiredCourseCodes: "CSEN 102" });
    expect(students).toHaveBeenCalledWith({ "assignments.courseCode": "CSEN 102" });
  });
});
