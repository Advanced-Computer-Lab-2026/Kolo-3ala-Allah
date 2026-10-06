import { afterEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import {
  assignStandardScheduleGroup,
  findReleasedScheduleStageForCourse,
  findScheduleCourseCodeReference,
  getScheduleSummary,
} from "./service.js";
import * as accountService from "../accounts/service.js";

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

    expect(find).toHaveBeenCalledWith({
      studentUserId: "student-1",
      academicTermId: "term-1",
    });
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

    expect(templates).toHaveBeenCalledWith({
      "assignments.courseCode": "CSEN 102",
    });

    expect(students).toHaveBeenCalledWith({
      requiredCourseCodes: "CSEN 102",
    });

    expect(students).toHaveBeenCalledWith({
      "assignments.courseCode": "CSEN 102",
    });
  });
});

describe("released schedules using a course offering (REQ-27)", () => {
  const chain = (value: unknown) => ({
    select: () => ({
      session: () => ({
        lean: async () => value,
      }),
    }),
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
          actions: [
            act("n1", "schedule-assigned", {
              actorRole: "coordinator",
            }),
          ],
        },
      ],
    );

    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBe("processed");
  });

  it("reports processed when both active and processed schedules use the course", async () => {
    stub(
      [schedule("s1"), schedule("s2")],
      [
        {
          studentUserId: "s1",
          actions: [act("s1", "ready-for-student-review")],
        },
        {
          studentUserId: "s2",
          actions: [act("s2", "processed")],
        },
      ],
    );

    expect(await findReleasedScheduleStageForCourse("term-1", "CSEN 501")).toBe("processed");
  });
});

describe("standard schedule group assignment (REQ-30)", () => {
  const normalStudent = {
    id: "student-1",
    fullName: "Normal Student",
    studentId: "64-10001",
    studentType: "normal-student" as const,
    major: "CS",
    currentSemester: 5,
    currentAcademicTermId: "term-1",
  };

  const template = {
    _id: { toString: () => "template-1" },
    assignments: [
      {
        courseCode: "CSEN 501",
        offeringRevision: 1,
        slotIds: ["lecture-1"],
      },
      {
        courseCode: "CSEN 502",
        offeringRevision: 2,
        slotIds: ["tutorial-1"],
      },
    ],
  };

  function stubSession() {
    const withTransaction = vi.fn(async (callback: () => Promise<void>) => callback());
    const endSession = vi.fn();

    vi.spyOn(mongoose, "startSession").mockResolvedValue({
      withTransaction,
      endSession,
    } as never);

    return { withTransaction, endSession };
  }

  function stubTemplate(value: typeof template | null = template) {
    return vi.spyOn(StandardScheduleTemplate, "findOne").mockReturnValue({
      session: () => ({
        lean: async () => value,
      }),
    } as never);
  }

  function stubExistingSchedule(value: { revision: number } | null) {
    return vi.spyOn(StudentSchedule, "findOne").mockReturnValue({
      session: () => ({
        lean: async () => value,
      }),
    } as never);
  }

  it("assigns a normal student to a published standard schedule group", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue(normalStudent);

    const templateLookup = stubTemplate();
    stubExistingSchedule(null);

    const { withTransaction, endSession } = stubSession();

    const scheduleUpdate = vi.spyOn(StudentSchedule, "findOneAndUpdate").mockResolvedValue({
      _id: { toString: () => "schedule-1" },
      revision: 1,
    } as never);

    const workflowUpdate = vi
      .spyOn(ScheduleWorkflow, "findOneAndUpdate")
      .mockResolvedValue({} as never);

    await assignStandardScheduleGroup("student-1", "term-1", "1", "coordinator-1");

    expect(templateLookup).toHaveBeenCalledWith({
      academicTermId: "term-1",
      major: "CS",
      semester: 5,
      groupNumber: "1",
      published: true,
    });

    expect(scheduleUpdate).toHaveBeenCalledWith(
      {
        studentUserId: "student-1",
        academicTermId: "term-1",
      },
      {
        $set: {
          kind: "standard",
          revision: 1,
          standardTemplateId: "template-1",
          groupNumber: "1",
          requiredCourseCodes: ["CSEN 501", "CSEN 502"],
          assignments: template.assignments,
          validation: {
            revision: null,
            checkedAt: null,
            checkedBy: null,
            blockingIssues: [],
          },
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        session: expect.anything(),
      },
    );

    expect(workflowUpdate).toHaveBeenCalledWith(
      {
        studentUserId: "student-1",
        academicTermId: "term-1",
      },
      {
        $push: {
          actions: expect.objectContaining({
            action: "schedule-assigned",
            actorUserId: "coordinator-1",
            sourceId: "schedule-1",
            revision: 1,
            actorRole: "coordinator",
            occurredAt: expect.any(Date),
          }),
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        session: expect.anything(),
      },
    );

    expect(withTransaction).toHaveBeenCalledOnce();
    expect(endSession).toHaveBeenCalledOnce();
  });

  it("reassigns a normal student to another group and increments the schedule revision", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue(normalStudent);

    const secondTemplate = {
      _id: { toString: () => "template-2" },
      assignments: [
        {
          courseCode: "CSEN 501",
          offeringRevision: 1,
          slotIds: ["lecture-2"],
        },
      ],
    };

    stubTemplate(secondTemplate);
    stubExistingSchedule({ revision: 1 });
    stubSession();

    const scheduleUpdate = vi.spyOn(StudentSchedule, "findOneAndUpdate").mockResolvedValue({
      _id: { toString: () => "schedule-1" },
      revision: 2,
    } as never);

    const workflowUpdate = vi
      .spyOn(ScheduleWorkflow, "findOneAndUpdate")
      .mockResolvedValue({} as never);

    await assignStandardScheduleGroup("student-1", "term-1", "2", "coordinator-1");

    expect(scheduleUpdate).toHaveBeenCalledWith(
      {
        studentUserId: "student-1",
        academicTermId: "term-1",
      },
      expect.objectContaining({
        $set: expect.objectContaining({
          kind: "standard",
          revision: 2,
          standardTemplateId: "template-2",
          groupNumber: "2",
          requiredCourseCodes: ["CSEN 501"],
          assignments: secondTemplate.assignments,
        }),
      }),
      expect.objectContaining({
        upsert: true,
      }),
    );

    expect(workflowUpdate).toHaveBeenCalledWith(
      {
        studentUserId: "student-1",
        academicTermId: "term-1",
      },
      expect.objectContaining({
        $push: {
          actions: expect.objectContaining({
            action: "schedule-assigned",
            revision: 2,
            sourceId: "schedule-1",
          }),
        },
      }),
      expect.objectContaining({
        upsert: true,
      }),
    );
  });

  it("rejects an advising student", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue({
      ...normalStudent,
      studentType: "advising-student",
    });

    const startSession = vi.spyOn(mongoose, "startSession");
    const templateLookup = vi.spyOn(StandardScheduleTemplate, "findOne");

    await expect(
      assignStandardScheduleGroup("student-1", "term-1", "1", "coordinator-1"),
    ).rejects.toThrow("Only normal students can be assigned to a standard schedule group");

    expect(startSession).not.toHaveBeenCalled();
    expect(templateLookup).not.toHaveBeenCalled();
  });

  it("rejects a student that does not exist", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue(null);

    const startSession = vi.spyOn(mongoose, "startSession");
    const templateLookup = vi.spyOn(StandardScheduleTemplate, "findOne");

    await expect(
      assignStandardScheduleGroup("missing-student", "term-1", "1", "coordinator-1"),
    ).rejects.toThrow("Student not found");

    expect(startSession).not.toHaveBeenCalled();
    expect(templateLookup).not.toHaveBeenCalled();
  });

  it.each([
    [{ major: null }, "missing major"],
    [{ currentSemester: null }, "missing semester"],
  ])(
    "rejects a normal student with incomplete schedule information: %s",
    async (change, _label) => {
      vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue({
        ...normalStudent,
        ...change,
      });

      const startSession = vi.spyOn(mongoose, "startSession");
      const templateLookup = vi.spyOn(StandardScheduleTemplate, "findOne");

      await expect(
        assignStandardScheduleGroup("student-1", "term-1", "1", "coordinator-1"),
      ).rejects.toThrow("Student schedule information is incomplete");

      expect(startSession).not.toHaveBeenCalled();
      expect(templateLookup).not.toHaveBeenCalled();
    },
  );

  it("rejects an unpublished or nonexistent standard schedule group", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue(normalStudent);

    stubTemplate(null);

    const { endSession } = stubSession();

    const scheduleUpdate = vi.spyOn(StudentSchedule, "findOneAndUpdate");
    const workflowUpdate = vi.spyOn(ScheduleWorkflow, "findOneAndUpdate");

    await expect(
      assignStandardScheduleGroup("student-1", "term-1", "9", "coordinator-1"),
    ).rejects.toThrow("Published standard schedule group not found");

    expect(StandardScheduleTemplate.findOne).toHaveBeenCalledWith({
      academicTermId: "term-1",
      major: "CS",
      semester: 5,
      groupNumber: "9",
      published: true,
    });

    expect(scheduleUpdate).not.toHaveBeenCalled();
    expect(workflowUpdate).not.toHaveBeenCalled();
    expect(endSession).toHaveBeenCalledOnce();
  });

  it("always ends the MongoDB session when assignment fails inside the transaction", async () => {
    vi.spyOn(accountService, "getScheduleStudent").mockResolvedValue(normalStudent);

    stubTemplate();
    stubExistingSchedule(null);

    const { endSession } = stubSession();

    vi.spyOn(StudentSchedule, "findOneAndUpdate").mockRejectedValue(
      new Error("Schedule update failed"),
    );

    const workflowUpdate = vi.spyOn(ScheduleWorkflow, "findOneAndUpdate");

    await expect(
      assignStandardScheduleGroup("student-1", "term-1", "1", "coordinator-1"),
    ).rejects.toThrow("Schedule update failed");

    expect(workflowUpdate).not.toHaveBeenCalled();
    expect(endSession).toHaveBeenCalledOnce();
  });
});
