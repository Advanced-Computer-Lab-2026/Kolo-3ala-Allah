import { getEligibleCourses } from "../accounts/service.js";
import { getScheduleStudent } from "../accounts/service.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getMandatoryCourseCandidates, normalizeCourseCode } from "../advising/service.js";
import {
  getTermOfferings,
  moveScheduleGroupSeats,
  OfferingScheduleCapacityError,
  withOfferingMutation,
} from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";
import type { WeeklySchedule } from "./calendar-contract.js";

export class DraftCourseAdditionError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "DraftCourseAdditionError";
  }
}

function actorCanEdit(actor: { id: string; role: string }) {
  return actor.role === "advisor" || actor.role === "coordinator";
}

type AdditionSlot = {
  id: string;
  component: string;
  groupNumber: string;
  sessionNumber: number;
  day: number;
  startTime: string;
  endTime: string;
  assignedStudentCount: number;
  maximumCapacity: number;
};

export async function listEligibleAdvisingDraftCourses(
  actor: { id: string; role: string },
  studentUserId: string,
) {
  if (!actorCanEdit(actor))
    throw new DraftCourseAdditionError("Advisor or Coordinator access required.", 403);
  const student = await getScheduleStudent(studentUserId);
  if (!student) throw new DraftCourseAdditionError("Advising student not found.", 404);
  if (student.studentType !== "advising-student")
    throw new DraftCourseAdditionError(
      "Only an advising student's draft schedule can be viewed.",
      400,
    );
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseAdditionError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  if (!student.currentAcademicTermId)
    throw new DraftCourseAdditionError(
      "No current academic term is assigned to this student.",
      404,
    );

  const schedule = await StudentSchedule.findOne({
    studentUserId: student.id,
    academicTermId: student.currentAcademicTermId,
  }).lean();
  if (!schedule)
    throw new DraftCourseAdditionError("No draft schedule exists for this advising student.", 404);
  const workflow = await ScheduleWorkflow.findOne({
    studentUserId: student.id,
    academicTermId: student.currentAcademicTermId,
  }).lean();
  const stage = scheduleStage(
    schedule.kind,
    schedule._id.toString(),
    schedule.revision,
    workflow?.actions ?? [],
  );
  if (schedule.kind !== "advising" || stage !== "draft")
    throw new DraftCourseAdditionError("Only a draft advising schedule can be changed.", 409);

  const [eligible, mandatory] = await Promise.all([
    getEligibleCourses(student.id, student.currentAcademicTermId),
    getMandatoryCourseCandidates(student.id),
  ]);
  const mandatoryCodes = new Set(
    (mandatory?.candidates ?? []).map((candidate) => normalizeCourseCode(candidate.courseCode)),
  );
  const draftCodes = new Set(
    [
      ...schedule.assignments.map((assignment) => assignment.courseCode),
      ...schedule.requiredCourseCodes,
    ].map(normalizeCourseCode),
  );
  return eligible.filter(
    (course) =>
      !mandatoryCodes.has(normalizeCourseCode(course.code)) &&
      !draftCodes.has(normalizeCourseCode(course.code)),
  );
}

export async function addAdvisingDraftCourse(
  actor: { id: string; role: string },
  studentUserId: string,
  courseCode: string,
  expectedRevision: number,
): Promise<WeeklySchedule> {
  if (!actorCanEdit(actor))
    throw new DraftCourseAdditionError("Advisor or Coordinator access required.", 403);
  const student = await getScheduleStudent(studentUserId);
  if (!student) throw new DraftCourseAdditionError("Advising student not found.", 404);
  if (student.studentType !== "advising-student")
    throw new DraftCourseAdditionError(
      "Only an advising student can have a draft course added.",
      400,
    );
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseAdditionError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  if (!student.currentAcademicTermId)
    throw new DraftCourseAdditionError("No draft schedule exists for this advising student.", 404);

  const academicTermId = student.currentAcademicTermId;
  const target = normalizeCourseCode(courseCode);
  await withOfferingMutation(academicTermId, async (session) => {
    const [schedule, workflow, eligible, mandatory] = await Promise.all([
      StudentSchedule.findOne({ studentUserId: student.id, academicTermId }).session(session),
      ScheduleWorkflow.findOne({ studentUserId: student.id, academicTermId })
        .session(session)
        .lean(),
      getEligibleCourses(student.id, academicTermId),
      getMandatoryCourseCandidates(student.id),
    ]);
    if (!schedule)
      throw new DraftCourseAdditionError(
        "No draft schedule exists for this advising student.",
        404,
      );
    const stage = scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      workflow?.actions ?? [],
    );
    if (schedule.kind !== "advising" || stage !== "draft")
      throw new DraftCourseAdditionError("Only a draft advising schedule can be changed.", 409);
    if (schedule.revision !== expectedRevision)
      throw new DraftCourseAdditionError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );

    const existingCodes = new Set([
      ...schedule.assignments.map((assignment) => normalizeCourseCode(assignment.courseCode)),
      ...schedule.requiredCourseCodes.map(normalizeCourseCode),
    ]);
    if (existingCodes.has(target))
      throw new DraftCourseAdditionError(
        "This course is already on the student's draft schedule.",
        409,
      );
    if (
      (mandatory?.candidates ?? []).some(
        (candidate) => normalizeCourseCode(candidate.courseCode) === target,
      )
    )
      throw new DraftCourseAdditionError(
        "Mandatory courses cannot be added through this action.",
        409,
      );
    const eligibleCourse = eligible.find((course) => normalizeCourseCode(course.code) === target);
    if (!eligibleCourse)
      throw new DraftCourseAdditionError(
        "This course is not eligible for the student's selected term.",
        409,
      );

    const [course] = await getCoursesByCodes([eligibleCourse.code], session);
    if (!course)
      throw new DraftCourseAdditionError("The course was not found in the catalogue.", 404);
    const canonicalCode = course.code.trim().replace(/\s+/g, " ");
    const offerings = await getTermOfferings(
      academicTermId,
      [canonicalCode, ...schedule.assignments.map((a) => a.courseCode)],
      session,
    );
    const offering = offerings.find(
      (item) => normalizeCourseCode(item.courseCode) === target && item.published,
    );
    if (!offering)
      throw new DraftCourseAdditionError(
        "No published offering is available for this course in the selected term.",
        404,
      );

    const required = course.requiredSessions ?? { lecture: 0, tutorial: 0, lab: 0 };
    const targetSlots = new Map<string, AdditionSlot[]>();
    for (const slot of offering.slots) {
      if (slot.assignedStudentCount >= slot.maximumCapacity) continue;
      const slots = targetSlots.get(slot.groupNumber) ?? [];
      slots.push(slot as AdditionSlot);
      targetSlots.set(slot.groupNumber, slots);
    }
    let selected: AdditionSlot[] = [];
    const groups = [...new Set(offering.slots.map((slot) => slot.groupNumber))].sort();
    for (const group of groups) {
      const groupSlots = targetSlots.get(group) ?? [];
      const candidate: AdditionSlot[] = [];
      let complete = true;
      for (const component of ["lecture", "tutorial", "lab"] as const) {
        const count = required[component] ?? 0;
        const componentSlots = groupSlots.filter((slot) => slot.component === component);
        const bySession = new Map<number, AdditionSlot>();
        for (const slot of componentSlots)
          if (
            slot.sessionNumber >= 1 &&
            (!bySession.has(slot.sessionNumber) ||
              slot.day < bySession.get(slot.sessionNumber)!.day)
          )
            bySession.set(slot.sessionNumber, slot);
        for (let sessionNumber = 1; sessionNumber <= count; sessionNumber++) {
          const slot = bySession.get(sessionNumber);
          if (!slot) {
            complete = false;
            break;
          }
          candidate.push(slot);
        }
        if (!complete) break;
      }
      if (!complete) continue;
      selected = candidate;
      break;
    }
    if (!selected.length && required.lecture + required.tutorial + required.lab > 0)
      throw new DraftCourseAdditionError(
        "No available teaching group has all required sessions for this course.",
        409,
      );

    const nextAssignments = [
      ...schedule.assignments.map((assignment) => ({
        courseCode: assignment.courseCode,
        offeringRevision: assignment.offeringRevision,
        slotIds: [...assignment.slotIds],
      })),
      {
        courseCode: canonicalCode,
        offeringRevision: offering.revision,
        slotIds: selected.map((slot) => slot.id),
      },
    ];
    const nextRequired = [...schedule.requiredCourseCodes, canonicalCode];
    try {
      await moveScheduleGroupSeats({
        academicTermId,
        from: schedule.assignments,
        to: nextAssignments,
        session,
      });
    } catch (error) {
      if (error instanceof OfferingScheduleCapacityError)
        throw new DraftCourseAdditionError(error.message, 409);
      throw error;
    }
    const updated = await StudentSchedule.findOneAndUpdate(
      { _id: schedule._id, revision: expectedRevision },
      {
        $set: {
          revision: expectedRevision + 1,
          assignments: nextAssignments,
          requiredCourseCodes: nextRequired,
        },
      },
      { returnDocument: "after", runValidators: true, session },
    );
    if (!updated)
      throw new DraftCourseAdditionError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );
  });

  return calendarService.getWeeklySchedule(
    {
      id: actor.id,
      role: actor.role === "coordinator" ? "coordinator" : "advisor",
      name: "",
      email: "",
    },
    student.id,
  );
}
