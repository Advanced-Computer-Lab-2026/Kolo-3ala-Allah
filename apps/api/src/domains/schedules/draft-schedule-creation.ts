import { getScheduleStudent } from "../accounts/service.js";
import { withOfferingMutation } from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent } from "./visibility.js";
import type { WeeklySchedule } from "./calendar-contract.js";

export class DraftScheduleCreationError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "DraftScheduleCreationError";
  }
}

export async function createAdvisingDraftSchedule(
  actor: { id: string; role: string },
  studentUserId: string,
  deps = {
    getStudent: getScheduleStudent,
    readSchedule: calendarService.getWeeklySchedule,
  },
): Promise<WeeklySchedule> {
  if (actor.role !== "advisor" && actor.role !== "coordinator") {
    throw new DraftScheduleCreationError("Advisor or Coordinator access required.", 403);
  }

  const student = await deps.getStudent(studentUserId);
  if (!student) {
    throw new DraftScheduleCreationError("Advising student not found.", 404);
  }
  if (student.studentType !== "advising-student") {
    throw new DraftScheduleCreationError(
      "Only an advising student can have a draft schedule created.",
      400,
    );
  }
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType)) {
    throw new DraftScheduleCreationError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  }
  if (!student.currentAcademicTermId) {
    throw new DraftScheduleCreationError(
      "No current academic term is assigned to this student.",
      404,
    );
  }

  const academicTermId = student.currentAcademicTermId;

  await withOfferingMutation(academicTermId, async (session) => {
    const existing = await StudentSchedule.findOne({
      studentUserId: student.id,
      academicTermId,
    }).session(session);

    if (existing) {
      throw new DraftScheduleCreationError(
        "A schedule already exists for this student in the current term.",
        409,
      );
    }

    const now = new Date();
    const [created] = await StudentSchedule.create(
      [
        {
          studentUserId: student.id,
          academicTermId,
          kind: "advising",
          revision: 1,
          standardTemplateId: null,
          groupNumber: null,
          requiredCourseCodes: [],
          assignments: [],
          validation: {
            revision: 1,
            checkedAt: now,
            checkedBy: actor.id,
            blockingIssues: ["No courses have been assigned."],
          },
        },
      ],
      { session },
    );

    if (!created) {
      throw new Error("Could not create schedule record.");
    }

    const draftAction = {
      action: "draft" as const,
      occurredAt: now,
      actorUserId: actor.id,
      actorRole: actor.role as "advisor" | "coordinator",
      sourceId: created._id.toString(),
      revision: 1,
    };

    await ScheduleWorkflow.findOneAndUpdate(
      { studentUserId: student.id, academicTermId },
      { $push: { actions: draftAction } },
      { upsert: true, session },
    );
  });

  return deps.readSchedule(
    {
      id: actor.id,
      role: actor.role === "coordinator" ? "coordinator" : "advisor",
      name: "",
      email: "",
    },
    student.id,
  );
}
