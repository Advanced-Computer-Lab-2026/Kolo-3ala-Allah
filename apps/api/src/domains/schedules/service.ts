import mongoose, { type ClientSession } from "mongoose";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { scheduleStage } from "./visibility.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { StudentType, ScheduleSummary } from "./contract.js";
import { getScheduleStudent } from "../accounts/service.js";

export class ScheduleAssignmentError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404,
  ) {
    super(message);
    this.name = "ScheduleAssignmentError";
  }
}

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

export async function assignStandardScheduleGroup(
  studentUserId: string,
  academicTermId: string,
  groupNumber: string,
  actorUserId: string,
) {
  const student = await getScheduleStudent(studentUserId);

  if (!student) {
    throw new ScheduleAssignmentError("Student not found", 404);
  }

  if (student.studentType !== "normal-student") {
    throw new ScheduleAssignmentError(
      "Only normal students can be assigned to a standard schedule group",
      400,
    );
  }

  if (!student.major || !student.currentSemester) {
    throw new ScheduleAssignmentError("Student schedule information is incomplete", 400);
  }

  const session = await mongoose.startSession();

  try {
    let schedule = null;

    await session.withTransaction(async () => {
      const template = await StandardScheduleTemplate.findOne({
        academicTermId,
        major: student.major,
        semester: student.currentSemester,
        groupNumber,
        published: true,
      })
        .session(session)
        .lean();

      if (!template) {
        throw new ScheduleAssignmentError("Published standard schedule group not found", 404);
      }

      const existingSchedule = await StudentSchedule.findOne({
        studentUserId,
        academicTermId,
      })
        .session(session)
        .lean();

      const revision = existingSchedule ? existingSchedule.revision + 1 : 1;

      schedule = await StudentSchedule.findOneAndUpdate(
        { studentUserId, academicTermId },
        {
          $set: {
            kind: "standard",
            revision,
            standardTemplateId: template._id.toString(),
            groupNumber,
            requiredCourseCodes: template.assignments.map((assignment) => assignment.courseCode),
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
          session,
        },
      );

      await ScheduleWorkflow.findOneAndUpdate(
        { studentUserId, academicTermId },
        {
          $push: {
            actions: {
              action: "schedule-assigned",
              occurredAt: new Date(),
              actorUserId,
              sourceId: schedule!._id.toString(),
              revision,
              actorRole: "coordinator",
            },
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          session,
        },
      );
    });

    return schedule;
  } finally {
    await session.endSession();
  }
}
