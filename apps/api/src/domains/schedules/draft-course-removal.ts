import { getScheduleStudent } from "../accounts/service.js";
import { getMandatoryCourseCandidates, normalizeCourseCode } from "../advising/service.js";
import {
  moveScheduleGroupSeats,
  OfferingScheduleCapacityError,
  withOfferingMutation,
} from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";
import type { WeeklySchedule } from "./calendar-contract.js";

export class DraftCourseRemovalError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "DraftCourseRemovalError";
  }
}

export async function removeAdvisingDraftCourse(
  actor: { id: string; role: string },
  studentUserId: string,
  courseCode: string,
  expectedRevision: number,
  deps = {
    getStudent: getScheduleStudent,
    getMandatoryCandidates: getMandatoryCourseCandidates,
    readSchedule: calendarService.getWeeklySchedule,
  },
): Promise<WeeklySchedule> {
  if (actor.role !== "advisor" && actor.role !== "coordinator")
    throw new DraftCourseRemovalError("Advisor or Coordinator access required.", 403);

  const student = await deps.getStudent(studentUserId);
  if (!student) throw new DraftCourseRemovalError("Advising student not found.", 404);
  if (student.studentType !== "advising-student")
    throw new DraftCourseRemovalError(
      "Only an advising student's draft schedule can be changed.",
      400,
    );
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseRemovalError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  if (!student.currentAcademicTermId)
    throw new DraftCourseRemovalError("No draft schedule exists for this advising student.", 404);

  const academicTermId = student.currentAcademicTermId;
  const target = normalizeCourseCode(courseCode);
  await withOfferingMutation(academicTermId, async (session) => {
    const [schedule, workflow] = await Promise.all([
      StudentSchedule.findOne({ studentUserId: student.id, academicTermId }).session(session),
      ScheduleWorkflow.findOne({ studentUserId: student.id, academicTermId })
        .session(session)
        .lean(),
    ]);
    if (!schedule)
      throw new DraftCourseRemovalError("No draft schedule exists for this advising student.", 404);
    const stage = scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      workflow?.actions ?? [],
    );
    if (schedule.kind !== "advising" || stage !== "draft")
      throw new DraftCourseRemovalError("Only a draft advising schedule can be changed.", 409);
    if (schedule.revision !== expectedRevision)
      throw new DraftCourseRemovalError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );

    const listed = [
      ...schedule.assignments.map((assignment) => assignment.courseCode),
      ...schedule.requiredCourseCodes,
    ];
    if (!listed.some((code) => normalizeCourseCode(code) === target))
      throw new DraftCourseRemovalError("This course is not on the student's draft schedule.", 404);

    const candidates = await deps.getMandatoryCandidates(student.id);
    if (!candidates) throw new DraftCourseRemovalError("Advising student not found.", 404);
    if (
      candidates.candidates.some(
        (candidate) => normalizeCourseCode(candidate.courseCode) === target,
      )
    )
      throw new DraftCourseRemovalError(
        "Mandatory courses cannot be removed from the draft schedule.",
        409,
      );

    const nextAssignments = schedule.assignments
      .filter((assignment) => normalizeCourseCode(assignment.courseCode) !== target)
      .map((assignment) => ({
        courseCode: assignment.courseCode,
        offeringRevision: assignment.offeringRevision,
        slotIds: [...assignment.slotIds],
      }));
    const nextRequired = schedule.requiredCourseCodes.filter(
      (code) => normalizeCourseCode(code) !== target,
    );
    try {
      await moveScheduleGroupSeats({
        academicTermId,
        from: schedule.assignments,
        to: nextAssignments,
        session,
      });
    } catch (error) {
      if (error instanceof OfferingScheduleCapacityError)
        throw new DraftCourseRemovalError(error.message, 409);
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
      throw new DraftCourseRemovalError(
        "This draft schedule changed. Refresh it and try again.",
        409,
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
