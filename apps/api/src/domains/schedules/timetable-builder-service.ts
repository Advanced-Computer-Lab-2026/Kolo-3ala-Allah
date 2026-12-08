import type { ClientSession } from "mongoose";
import { getScheduleStudent, type CurrentAccount } from "../accounts/service.js";
import { schedulingPreferencesService } from "../advising/preferences-service.js";
import { getCoursesByCodes } from "../courses/service.js";
import {
  getTermOfferings,
  moveScheduleGroupSeats,
  OfferingScheduleCapacityError,
  withOfferingMutation,
} from "../offerings/service.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { calendarService } from "./calendar-service.js";
import { getDraftAcademicRules } from "./draft-academic-rules.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import type {
  ApplyTimetableBuilder,
  TimetableBuilderPreview,
} from "./timetable-builder-contract.js";
import { searchAdvisingTimetable } from "./timetable-builder-search.js";
import { inspectAssignments } from "./validation.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";

type Actor = CurrentAccount;

export class TimetableBuilderError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "TimetableBuilderError";
  }
}

async function getBuilderStudent(actor: Actor, studentId: string) {
  if (actor.role !== "advisor" && actor.role !== "coordinator")
    throw new TimetableBuilderError("Advisor or Coordinator access required.", 403);
  const student = await getScheduleStudent(studentId);
  if (!student) throw new TimetableBuilderError("Advising student not found.", 404);
  if (student.studentType !== "advising-student")
    throw new TimetableBuilderError("Only advising drafts can use the timetable builder.", 400);
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new TimetableBuilderError("This student's draft is outside your permitted scope.", 403);
  if (!student.currentAcademicTermId)
    throw new TimetableBuilderError("No current academic term is assigned.", 404);
  return { ...student, academicTermId: student.currentAcademicTermId };
}

async function loadBuilderDraft(
  student: Awaited<ReturnType<typeof getBuilderStudent>>,
  session: ClientSession | null = null,
) {
  const { id: studentUserId, academicTermId } = student;
  const term = await getAcademicTerm(academicTermId, session);
  if (!term) throw new TimetableBuilderError("The current academic term is unavailable.", 404);
  if (!isBeforeTermDeadline(term, "advising", new Date()))
    throw new TimetableBuilderError("The advising deadline has passed.", 409);
  const schedule = await StudentSchedule.findOne({ studentUserId, academicTermId })
    .session(session)
    .lean();
  if (!schedule) throw new TimetableBuilderError("Create an advising draft first.", 404);
  const workflow = await ScheduleWorkflow.findOne({ studentUserId, academicTermId })
    .session(session)
    .lean();
  if (
    schedule.kind !== "advising" ||
    scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      workflow?.actions ?? [],
    ) !== "draft"
  )
    throw new TimetableBuilderError(
      "Only an open advising draft can use the timetable builder.",
      409,
    );

  const codes = schedule.assignments.map((assignment) => assignment.courseCode);
  const courses = await getCoursesByCodes(codes, session);
  const offerings = (await getTermOfferings(academicTermId, codes, session)).map((offering) => ({
    ...offering,
    offeringId: offering._id.toString(),
  }));
  return {
    schedule,
    courses,
    offerings,
    academicRules: await getDraftAcademicRules(student, academicTermId),
  };
}

export async function previewAdvisingTimetable(
  actor: Actor,
  studentId: string,
): Promise<TimetableBuilderPreview> {
  const student = await getBuilderStudent(actor, studentId);
  const { academicTermId } = student;
  const { schedule, courses, offerings, academicRules } = await loadBuilderDraft(student);
  const emptyGroups = schedule.assignments.map(({ courseCode }) => ({
    courseCode,
    offeringRevision:
      offerings.find((offering) => offering.courseCode === courseCode)?.revision ?? 0,
    slotIds: [],
  }));
  const preflight = inspectAssignments(
    academicTermId,
    schedule.requiredCourseCodes,
    emptyGroups,
    courses,
    offerings,
    { ...academicRules.options, allowUnassignedComponents: true },
  );
  const issues = [...academicRules.issues, ...preflight.issues];
  if (issues.length) return { status: "blocked", issues };
  const preferenceView = await schedulingPreferencesService.getForStudent(actor, student.id);
  if (preferenceView.academicTerm.id !== academicTermId)
    throw new TimetableBuilderError(
      "The student's current term changed. Refresh and try again.",
      409,
    );
  const result = searchAdvisingTimetable({
    assignments: schedule.assignments,
    courses,
    offerings,
    preferences: preferenceView.preferences,
  });
  if (!result.assignments)
    return {
      status: result.limited ? "search-limited" : "blocked",
      issues: result.issues,
    };
  const proposed = inspectAssignments(
    academicTermId,
    schedule.requiredCourseCodes,
    result.assignments,
    courses,
    offerings,
    academicRules.options,
  );
  if (proposed.issues.length) return { status: "blocked", issues: proposed.issues };
  const currentSessions = inspectAssignments(
    academicTermId,
    [],
    schedule.assignments,
    courses,
    offerings,
    { allowUnassignedComponents: true },
  ).sessions;
  const projectedIds = new Set(proposed.sessions.map(({ id }) => id));
  return {
    status: "ready",
    apply: { academicTermId, expectedRevision: schedule.revision, assignments: result.assignments },
    sessions: proposed.sessions,
    movedSessions: currentSessions.filter(({ id }) => !projectedIds.has(id)),
    preferences: result.preferences,
    searchLimited: result.limited,
  };
}

export async function applyAdvisingTimetable(
  actor: Actor,
  studentId: string,
  input: ApplyTimetableBuilder,
) {
  const student = await getBuilderStudent(actor, studentId);
  const { academicTermId } = student;
  if (input.academicTermId !== academicTermId)
    throw new TimetableBuilderError(
      "The student's current term changed. Refresh and try again.",
      409,
    );
  await withOfferingMutation(academicTermId, async (session) => {
    const currentStudent = await getBuilderStudent(actor, studentId);
    if (currentStudent.academicTermId !== academicTermId)
      throw new TimetableBuilderError(
        "The student's current term changed. Refresh and try again.",
        409,
      );
    const { schedule, offerings, courses, academicRules } = await loadBuilderDraft(
      currentStudent,
      session,
    );
    if (schedule.revision !== input.expectedRevision)
      throw new TimetableBuilderError(
        "This draft changed. Refresh the timetable preview and try again.",
        409,
      );

    const chosen = new Map(
      input.assignments.map((assignment) => [assignment.courseCode, assignment]),
    );
    const assignments = schedule.assignments.map(({ courseCode }) => chosen.get(courseCode));
    if (
      chosen.size !== input.assignments.length ||
      chosen.size !== assignments.length ||
      assignments.some((assignment) => !assignment)
    )
      throw new TimetableBuilderError(
        "The preview must assign exactly the courses in the current draft.",
        409,
      );
    const next = assignments.filter((assignment) => assignment !== undefined);
    const validation = inspectAssignments(
      academicTermId,
      schedule.requiredCourseCodes,
      next,
      courses,
      offerings,
      academicRules.options,
    );
    const issues = [...academicRules.issues, ...validation.issues];
    if (issues.length) throw new TimetableBuilderError(issues.join(" "), 409);

    try {
      await moveScheduleGroupSeats({
        academicTermId,
        from: schedule.assignments,
        to: next,
        session,
      });
    } catch (error) {
      if (error instanceof OfferingScheduleCapacityError)
        throw new TimetableBuilderError(error.message, 409);
      throw error;
    }

    const revision = schedule.revision + 1;
    const updated = await StudentSchedule.updateOne(
      { _id: schedule._id, revision: schedule.revision },
      {
        $set: {
          assignments: next,
          revision,
          validation: { revision, checkedAt: new Date(), checkedBy: actor.id, blockingIssues: [] },
        },
      },
      { session, runValidators: true },
    );
    if (updated.matchedCount !== 1)
      throw new TimetableBuilderError(
        "This draft changed. Refresh the timetable preview and try again.",
        409,
      );
  });
  return calendarService.getWeeklySchedule(actor, student.id);
}
