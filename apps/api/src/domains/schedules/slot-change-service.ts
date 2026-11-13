import type { ClientSession } from "mongoose";
import { getCoursesByCodes } from "../courses/service.js";
import {
  getTermOfferings,
  moveScheduleGroupSeats,
  OfferingScheduleCapacityError,
} from "../offerings/service.js";
import { calendarSessionSchema, type CalendarSession } from "./calendar-contract.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { inspectAssignments } from "./validation.js";
import { scheduleStage } from "./visibility.js";

export class ScheduleSlotChangeError extends Error {
  constructor(
    public readonly status: 400 | 409,
    message: string,
  ) {
    super(message);
  }
}

export type SlotChangeReference = {
  academicTermId: string;
  scheduleId: string;
  scheduleRevision: number;
  courseCode: string;
  componentType: string;
  currentSlot: CalendarSession;
};

/** Reads the current revision, not the submitted revision's potentially stale timetable. */
export async function getSlotChangeScheduleContext(
  studentUserId: string,
  request: SlotChangeReference,
  session: ClientSession | null = null,
) {
  if (!/^[a-f\d]{24}$/i.test(request.scheduleId)) {
    throw new ScheduleSlotChangeError(409, "The submitted schedule reference is no longer valid.");
  }
  const schedule = await StudentSchedule.findOne({
    _id: request.scheduleId,
    studentUserId,
    academicTermId: request.academicTermId,
    kind: "advising",
  })
    .session(session)
    .lean();
  const workflow = await ScheduleWorkflow.findOne({
    studentUserId,
    academicTermId: request.academicTermId,
  })
    .session(session)
    .lean();
  if (
    !schedule ||
    !workflow ||
    workflow.actions.at(-1)?.action !== "ready-for-student-review" ||
    request.scheduleRevision > schedule.revision ||
    scheduleStage(schedule.kind, schedule._id.toString(), schedule.revision, workflow.actions) !==
      "review-ready" ||
    schedule.validation?.revision !== schedule.revision ||
    !schedule.validation.checkedAt ||
    !schedule.validation.checkedBy ||
    schedule.validation.blockingIssues.length > 0
  ) {
    throw new ScheduleSlotChangeError(
      409,
      "The completed schedule must still be Ready for Student Review.",
    );
  }
  const codes = schedule.assignments.map((assignment) => assignment.courseCode);
  // Keep session operations sequential: MongoDB transactions do not support parallel operations.
  const courses = await getCoursesByCodes(codes, session);
  const offerings = await getTermOfferings(request.academicTermId, codes, session);
  const inspected = inspectAssignments(
    request.academicTermId,
    schedule.requiredCourseCodes,
    schedule.assignments,
    courses,
    offerings,
  );
  if (inspected.issues.length) throw new ScheduleSlotChangeError(409, inspected.issues.join(" "));
  const currentSlot = inspected.sessions.find((slot) => slot.id === request.currentSlot.id);
  if (
    !currentSlot ||
    currentSlot.courseCode !== request.courseCode ||
    currentSlot.component !== request.componentType ||
    JSON.stringify(calendarSessionSchema.parse(currentSlot)) !==
      JSON.stringify(calendarSessionSchema.parse(request.currentSlot))
  ) {
    throw new ScheduleSlotChangeError(
      409,
      "The requested slot is no longer the student's current assignment. Refresh the request.",
    );
  }
  const offering = offerings.find((item) => item.courseCode === request.courseCode)!;
  const oldSlot = offering.slots.find(
    (slot) => `${request.courseCode}:${slot.id}` === currentSlot.id,
  )!;
  return { schedule, workflow, courses, offerings, offering, oldSlot, currentSlot };
}

export type SlotChangeScheduleContext = Awaited<ReturnType<typeof getSlotChangeScheduleContext>>;

export function inspectSlotReplacement(
  context: SlotChangeScheduleContext,
  replacementSlotId: string,
) {
  const { schedule, offering, oldSlot, currentSlot } = context;
  const replacement = offering.slots.find((slot) => slot.id === replacementSlotId);
  if (
    !replacement ||
    replacement.id === oldSlot.id ||
    replacement.component !== oldSlot.component ||
    replacement.sessionNumber !== oldSlot.sessionNumber
  ) {
    throw new ScheduleSlotChangeError(
      400,
      "Select an exact replacement for the same course, component and session.",
    );
  }
  const assignments = schedule.assignments.map((assignment) => ({
    courseCode: assignment.courseCode,
    offeringRevision: assignment.offeringRevision,
    slotIds: assignment.slotIds.map((id) =>
      assignment.courseCode === offering.courseCode && id === oldSlot.id ? replacement.id : id,
    ),
  }));
  const inspected = inspectAssignments(
    schedule.academicTermId,
    schedule.requiredCourseCodes,
    assignments,
    context.courses,
    context.offerings,
  );
  const issues = [...inspected.issues];
  if (replacement.assignedStudentCount >= replacement.maximumCapacity)
    issues.push("The replacement slot has no remaining seats.");
  const slot = calendarSessionSchema.parse({
    ...currentSlot,
    ...replacement,
    id: `${offering.courseCode}:${replacement.id}`,
  });
  return {
    assignments,
    slot,
    issues,
    remainingCapacity: Math.max(0, replacement.maximumCapacity - replacement.assignedStudentCount),
  };
}

/** Caller holds the term mutation lock and the request transaction. */
export async function replaceAdvisingScheduleSlot(
  studentUserId: string,
  request: SlotChangeReference,
  replacementSlotId: string,
  actor: { id: string; role: "advisor" | "coordinator" },
  occurredAt: Date,
  session: ClientSession,
) {
  const context = await getSlotChangeScheduleContext(studentUserId, request, session);
  const replacement = inspectSlotReplacement(context, replacementSlotId);
  if (replacement.issues.length)
    throw new ScheduleSlotChangeError(409, replacement.issues.join(" "));
  try {
    await moveScheduleGroupSeats({
      academicTermId: request.academicTermId,
      from: context.schedule.assignments,
      to: replacement.assignments,
      session,
    });
  } catch (error) {
    if (error instanceof OfferingScheduleCapacityError)
      throw new ScheduleSlotChangeError(409, error.message);
    throw error;
  }
  const revision = context.schedule.revision + 1;
  const changed = await StudentSchedule.updateOne(
    { _id: context.schedule._id, revision: context.schedule.revision },
    {
      $set: {
        assignments: replacement.assignments,
        revision,
        validation: { revision, checkedAt: occurredAt, checkedBy: actor.id, blockingIssues: [] },
      },
    },
    { session, runValidators: true },
  );
  if (changed.matchedCount !== 1)
    throw new ScheduleSlotChangeError(
      409,
      "The schedule changed during review. Refresh and try again.",
    );
  const workflowChanged = await ScheduleWorkflow.updateOne(
    { _id: context.workflow._id },
    {
      $push: {
        actions: {
          action: "ready-for-student-review",
          sourceId: request.scheduleId,
          revision,
          occurredAt,
          actorUserId: actor.id,
          actorRole: actor.role,
        },
      },
    },
    { session, runValidators: true },
  );
  if (workflowChanged.matchedCount !== 1)
    throw new ScheduleSlotChangeError(409, "The schedule workflow changed during review.");
  return { replacementSlot: replacement.slot, scheduleRevision: revision };
}
