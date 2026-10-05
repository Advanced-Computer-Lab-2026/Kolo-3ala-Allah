import type { ClientSession } from "mongoose";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { scheduleStage } from "./visibility.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { StudentType, ScheduleSummary } from "./contract.js";

export async function getScheduleSummary(
  userId: string,
  studentType: StudentType,
  academicTermId: string | null,
): Promise<ScheduleSummary> {
  const workflow = academicTermId
    ? await ScheduleWorkflow.findOne({ studentUserId: userId, academicTermId }).lean()
    : null;
  return deriveScheduleStatus(studentType, workflow?.actions ?? []);
}

export type ScheduleCourseCodeReference =
  | "standard-schedule-template"
  | "student-schedule-required-courses"
  | "student-schedule-assignments";

export async function findScheduleCourseCodeReference(
  courseCode: string,
): Promise<ScheduleCourseCodeReference | null> {
  if (await StandardScheduleTemplate.exists({ "assignments.courseCode": courseCode }))
    return "standard-schedule-template";
  if (await StudentSchedule.exists({ requiredCourseCodes: courseCode }))
    return "student-schedule-required-courses";
  if (await StudentSchedule.exists({ "assignments.courseCode": courseCode }))
    return "student-schedule-assignments";
  return null;
}

export type ReleasedScheduleStage = "review-ready" | "processed";

/**
 * The most advanced released stage among the term's student schedules that assign the course.
 * Draft schedules are not released and are ignored.
 */
export async function findReleasedScheduleStageForCourse(
  academicTermId: string,
  courseCode: string,
  session: ClientSession | null = null,
): Promise<ReleasedScheduleStage | null> {
  const schedules = await StudentSchedule.find({
    academicTermId,
    "assignments.courseCode": courseCode,
  })
    .select("studentUserId kind revision")
    .session(session)
    .lean();
  if (!schedules.length) return null;
  const workflows = await ScheduleWorkflow.find({
    academicTermId,
    studentUserId: { $in: schedules.map((schedule) => schedule.studentUserId) },
  })
    .select("studentUserId actions")
    .session(session)
    .lean();
  const actionsByStudent = new Map(
    workflows.map((workflow) => [workflow.studentUserId, workflow.actions]),
  );
  let found: ReleasedScheduleStage | null = null;
  for (const schedule of schedules) {
    const stage = scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      actionsByStudent.get(schedule.studentUserId) ?? [],
    );
    if (stage === "processed") return stage;
    if (stage === "review-ready") found = stage;
  }
  return found;
}
