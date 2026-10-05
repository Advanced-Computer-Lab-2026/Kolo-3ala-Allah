import { afterEach, describe, expect, it, vi } from "vitest";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import {
  findReleasedScheduleStageForCourse,
  findScheduleCourseCodeReference,
  getScheduleSummary,
} from "./service.js";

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

describe("released schedules using a course offering (REQ-27)", () => {
  const chain = (value: unknown) => ({
    select: () => ({ session: () => ({ lean: async () => value }) }),
  });
  const schedule = (studentUserId: string, kind = "advising", revision = 1) => ({
    _id: { toString: () => `schedule-${studentUserId}` },
    studentUserId,
    kind,
    revision,
  });
  const act = (studentUserId: string, action: string, extra: object = {}) => ({
    action,
    sourceId: `schedule-${studentUserId}`,
    revision: 1,
    actorRole: "advisor",
    ...extra,
  });
  function stub(schedules: unknown[], workflows: { studentUserId: string; actions: unknown[] }[]) {
    const students = vi.spyOn(StudentSchedule, "find").mockReturnValue(chain(schedules) as never);
    const flows = vi.spyOn(ScheduleWorkflow, "find").mockReturnValue(chain(workflows) as never);
    return { students, flows };
  }

  it("returns null without reading workflows when no schedule assigns the course", async () => {
    const { students, flows } = stub([], []);
    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBeNull();
    expect(students).toHaveBeenCalledWith({
      academicTermId: "term-1",
      "assignments.courseCode": "CSEN 501",
    });
    expect(flows).not.toHaveBeenCalled();
  });

  it("reads workflows only for the matching students in the same term", async () => {
    const { flows } = stub([schedule("s1")], [{ studentUserId: "s1", actions: [] }]);
    await findReleasedScheduleStageForCourse("term-1", "CSEN 501");
    expect(flows).toHaveBeenCalledWith({
      academicTermId: "term-1",
      studentUserId: { $in: ["s1"] },
    });
  });

  it.each([
    [
      "a processed advising schedule",
      [act("s1", "draft"), act("s1", "ready-for-student-review"), act("s1", "processed")],
      "processed",
    ],
    [
      "an advising schedule Ready for Student Review",
      [act("s1", "draft"), act("s1", "ready-for-student-review")],
      "review-ready",
    ],
    [
      "a review-ready schedule with a pending change request",
      [act("s1", "ready-for-student-review"), act("s1", "change-request-pending")],
      "review-ready",
    ],
    ["an unreleased draft", [act("s1", "draft")], null],
    ["a schedule reopened after processing", [act("s1", "processed"), act("s1", "reopened")], null],
    ["a release for an older schedule revision", [act("s1", "processed", { revision: 0 })], null],
    [
      "a release by a non-staff actor",
      [act("s1", "processed", { actorRole: "administrator" })],
      null,
    ],
    ["no workflow actions", [], null],
  ] as const)("classifies %s", async (_label, actions, expected) => {
    stub([schedule("s1")], [{ studentUserId: "s1", actions: [...actions] }]);
    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBe(expected);
  });

  it("treats an assigned standard schedule as processed", async () => {
    stub(
      [schedule("n1", "standard")],
      [
        {
          studentUserId: "n1",
          actions: [act("n1", "schedule-assigned", { actorRole: "coordinator" })],
        },
      ],
    );
    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBe("processed");
  });

  it("reports processed when both active and processed schedules use the course", async () => {
    stub(
      [schedule("s1"), schedule("s2")],
      [
        { studentUserId: "s1", actions: [act("s1", "ready-for-student-review")] },
        { studentUserId: "s2", actions: [act("s2", "processed")] },
      ],
    );
    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBe("processed");
  });
});
