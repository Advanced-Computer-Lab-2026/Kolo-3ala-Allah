import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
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
