import { getScheduleStudent, getStudentProfile } from "../accounts/service.js";
import { getMandatoryCourseCandidates } from "../advising/service.js";
import { calculateCreditHourAllowance } from "../accounts/academic-policy.js";
import { getActivatedExtraCreditHours } from "../finance/credit-hour-summary.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings, withOfferingMutation } from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";
import { inspectAssignments } from "./validation.js";
import type { WeeklySchedule } from "./calendar-contract.js";

export class DraftScheduleSaveError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "DraftScheduleSaveError";
  }
}

export async function saveAdvisingDraftSchedule(
  actor: { id: string; role: string },
  studentUserId: string,
  options: { expectedRevision?: number | undefined } = {},
  deps = {
    getStudent: getScheduleStudent,
    getCourses: getCoursesByCodes,
    getOfferings: getTermOfferings,
    readSchedule: calendarService.getWeeklySchedule,
  },
): Promise<WeeklySchedule> {
  if (actor.role !== "advisor" && actor.role !== "coordinator") {
    throw new DraftScheduleSaveError("Advisor or Coordinator access required.", 403);
  }

  const student = await deps.getStudent(studentUserId);
  if (!student) {
    throw new DraftScheduleSaveError("Advising student not found.", 404);
  }
  if (student.studentType !== "advising-student") {
    throw new DraftScheduleSaveError(
      "Only an advising student can have a draft schedule saved.",
      400,
    );
  }
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType)) {
    throw new DraftScheduleSaveError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  }
  if (!student.currentAcademicTermId) {
    throw new DraftScheduleSaveError("No current academic term is assigned to this student.", 404);
  }

  const academicTermId = student.currentAcademicTermId;

  await withOfferingMutation(academicTermId, async (session) => {
    const [schedule, workflow] = await Promise.all([
      StudentSchedule.findOne({ studentUserId: student.id, academicTermId }).session(session),
      ScheduleWorkflow.findOne({ studentUserId: student.id, academicTermId })
        .session(session)
        .lean(),
    ]);

    if (!schedule) {
      throw new DraftScheduleSaveError("No draft schedule exists for this advising student.", 404);
    }

    const stage = scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      workflow?.actions ?? [],
    );

    if (schedule.kind !== "advising" || stage !== "draft") {
      throw new DraftScheduleSaveError(
        "Only an advising schedule in draft stage can be saved as a draft.",
        409,
      );
    }

    if (options.expectedRevision !== undefined && schedule.revision !== options.expectedRevision) {
      throw new DraftScheduleSaveError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );
    }

    const nextRevision = schedule.revision + 1;
    const now = new Date();

    const codes = schedule.assignments.map((a) => a.courseCode);
    const [courses, offerings, candidates, profile, extraHours] = await Promise.all([
      deps.getCourses(codes, session),
      deps.getOfferings(academicTermId, codes, session),
      getMandatoryCourseCandidates(student.id),
      getStudentProfile(student.id),
      getActivatedExtraCreditHours(student.id, academicTermId),
    ]);

    const mandatoryCourseCodes = candidates?.candidates.map((c) => c.courseCode);
    const completedCourseCodes = profile
      ? (profile.completedCourses ?? []).map((c) => c.courseCode)
      : undefined;
    const allowance = calculateCreditHourAllowance(
      student.currentSemester,
      profile?.academicStanding,
    );
    const maxCreditHours =
      allowance?.allowedHours !== null && allowance?.allowedHours !== undefined
        ? allowance.allowedHours + extraHours
        : undefined;
    const ruleDataIssues = [
      ...(candidates ? [] : ["Mandatory course requirements could not be verified."]),
      ...(profile ? [] : ["Completed course history could not be verified."]),
      ...(!allowance && student.currentSemester !== 1 && student.currentSemester !== 2
        ? ["Allowed credit-hour limit could not be verified."]
        : []),
    ];

    const inspected = inspectAssignments(
      academicTermId,
      schedule.requiredCourseCodes,
      schedule.assignments,
      courses,
      offerings,
      {
        ...(mandatoryCourseCodes ? { mandatoryCourseCodes } : {}),
        ...(completedCourseCodes ? { completedCourseCodes } : {}),
        ...(maxCreditHours !== undefined ? { maxCreditHours } : {}),
      },
    );

    const updated = await StudentSchedule.findOneAndUpdate(
      { _id: schedule._id, revision: schedule.revision },
      {
        $set: {
          revision: nextRevision,
          validation: {
            revision: nextRevision,
            checkedAt: now,
            checkedBy: actor.id,
            blockingIssues: [...inspected.issues, ...ruleDataIssues],
          },
        },
      },
      { returnDocument: "after", runValidators: true, session },
    );

    if (!updated) {
      throw new DraftScheduleSaveError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );
    }

    const draftAction = {
      action: "draft" as const,
      occurredAt: now,
      actorUserId: actor.id,
      actorRole: actor.role as "advisor" | "coordinator",
      sourceId: schedule._id.toString(),
      revision: nextRevision,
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
