import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { deriveScheduleStatus } from "./workflow.js";
import type {
  StudentType,
  ScheduleSummary,
  StudentScheduleView,
  RegisteredCourse,
} from "./contract.js";
import { getStudentProfile } from "../accounts/service.js";

export class DraftNotReadyError extends Error {
  readonly code = "DRAFT_NOT_READY";
  readonly status = 403;
  constructor(message = "Schedule draft is not yet ready for student review.") {
    super(message);
    this.name = "DraftNotReadyError";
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

function normalizeCourse(c: any): RegisteredCourse {
  const lecture = c.lecture ?? c.slots?.find((s: any) => s.type === "lecture") ?? null;
  const tutorial = c.tutorial ?? c.slots?.find((s: any) => s.type === "tutorial") ?? null;
  const lab = c.lab ?? c.slots?.find((s: any) => s.type === "lab") ?? null;
  const rawSlots =
    Array.isArray(c.slots) && c.slots.length > 0
      ? c.slots
      : [lecture, tutorial, lab].filter(Boolean);

  const slots = rawSlots.map((s: any) => ({
    type: s.type,
    groupNumber: s.groupNumber,
    day: s.day,
    startTime: s.startTime,
    endTime: s.endTime,
    room: s.room,
    instructor: s.instructor ?? null,
  }));

  return {
    courseCode: c.courseCode,
    courseTitle: c.courseTitle,
    creditHours: c.creditHours,
    courseType: c.courseType ?? "core",
    lecture: lecture
      ? {
          type: "lecture",
          groupNumber: lecture.groupNumber,
          day: lecture.day,
          startTime: lecture.startTime,
          endTime: lecture.endTime,
          room: lecture.room,
          instructor: lecture.instructor ?? null,
        }
      : null,
    tutorial: tutorial
      ? {
          type: "tutorial",
          groupNumber: tutorial.groupNumber,
          day: tutorial.day,
          startTime: tutorial.startTime,
          endTime: tutorial.endTime,
          room: tutorial.room,
          instructor: tutorial.instructor ?? null,
        }
      : null,
    lab: lab
      ? {
          type: "lab",
          groupNumber: lab.groupNumber,
          day: lab.day,
          startTime: lab.startTime,
          endTime: lab.endTime,
          room: lab.room,
          instructor: lab.instructor ?? null,
        }
      : null,
    slots,
  };
}

export async function getStudentSchedule(
  user: { id: string; role: string; name?: string },
  options?: { termId?: string },
): Promise<StudentScheduleView> {
  if (user.role !== "normal-student" && user.role !== "advising-student") {
    throw new Error("Only normal and advising students have a registered course schedule.");
  }

  const profile = await getStudentProfile(user.id);
  const termId = options?.termId ?? profile?.currentAcademicTermId ?? "2024-2025-spring";

  const summary = await getScheduleSummary(user.id, user.role as StudentType, termId);

  // Advising rule (Req 31, E32): Incomplete drafts remain hidden from the advising student.
  if (
    user.role === "advising-student" &&
    (summary.status === "draft" || summary.status === "not-started")
  ) {
    throw new DraftNotReadyError(
      "Your schedule draft is currently in progress and will become available once marked Ready for Student Review.",
    );
  }

  const record = await StudentSchedule.findOne({
    studentUserId: user.id,
    academicTermId: termId,
  }).lean();

  if (!record || !record.courses || record.courses.length === 0) {
    return {
      studentUserId: user.id,
      studentId: profile?.studentId ?? null,
      studentName: user.name ?? "Student",
      studentRole: user.role as "normal-student" | "advising-student",
      academicTermId: termId,
      scheduleGroupId: profile?.studyGroup ?? null,
      status: summary.status,
      totalCreditHours: 0,
      registeredCourses: [],
    };
  }

  const registeredCourses = record.courses.map(normalizeCourse);
  const totalCreditHours = registeredCourses.reduce((sum, c) => sum + c.creditHours, 0);

  return {
    studentUserId: user.id,
    studentId: profile?.studentId ?? null,
    studentName: user.name ?? "Student",
    studentRole: user.role as "normal-student" | "advising-student",
    academicTermId: termId,
    scheduleGroupId: record.scheduleGroupId ?? profile?.studyGroup ?? null,
    status: summary.status,
    totalCreditHours,
    registeredCourses,
  };
}

export async function getRegisteredCourseDetails(
  user: { id: string; role: string; name?: string },
  courseCode: string,
  options?: { termId?: string },
): Promise<RegisteredCourse | null> {
  const schedule = await getStudentSchedule(user, options);
  const normalizedTarget = courseCode.replace(/\s+/g, "").toUpperCase();
  const course = schedule.registeredCourses.find(
    (c) => c.courseCode.replace(/\s+/g, "").toUpperCase() === normalizedTarget,
  );
  return course ?? null;
}
