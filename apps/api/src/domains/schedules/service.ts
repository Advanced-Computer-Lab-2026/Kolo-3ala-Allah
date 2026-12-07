import type { ClientSession } from "mongoose";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { scheduleStage } from "./visibility.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { StudentType, ScheduleSummary } from "./contract.js";
import { getCoursesByCodes } from "../courses/service.js";
import {
  OfferingScheduleCapacityError,
  getTermOfferings,
  moveScheduleGroupSeats,
  withOfferingMutation,
} from "../offerings/service.js";
import { inspectAssignments } from "./validation.js";
import type { CalendarSession } from "./calendar-contract.js";
import { getScheduleStudent } from "../accounts/service.js";
import { calendarService } from "./calendar-service.js";
import {
  scheduleDays,
  type StudentScheduleView,
  type RegisteredCourse,
  type ScheduleSlot,
} from "./contract.js";

export class ScheduleAssignmentError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404 | 409,
  ) {
    super(message);
    this.name = "ScheduleAssignmentError";
  }
}

export type EligibleDestinationGroup = {
  templateId: string;
  groupNumber: string;
  major: string;
  semester: number;
  academicTermId: string;
  courseCodes: string[];
  sessions: CalendarSession[];
  daysOff: number[];
};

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

export async function getEligibleDestinationGroups(
  academicTermId: string,
  currentGroupNumber: string | null,
  studentCourseCodes: readonly string[],
  deps = {
    getTemplates: async (termId: string) =>
      StandardScheduleTemplate.find({ academicTermId: termId, published: true }).lean(),
    getCourses: getCoursesByCodes,
    getOfferings: getTermOfferings,
  },
): Promise<EligibleDestinationGroup[]> {
  const studentSet = new Set(studentCourseCodes);
  if (studentSet.size === 0) return [];

  const templates = await deps.getTemplates(academicTermId);
  const eligibleTemplates = templates.filter((template) => {
    // Exclude student's own current group
    if (currentGroupNumber && template.groupNumber === currentGroupNumber) {
      return false;
    }
    // Exact course-code set match: no additional or missing subject
    const templateCodes = new Set(template.assignments.map((a) => a.courseCode));
    if (templateCodes.size !== studentSet.size) {
      return false;
    }
    for (const code of studentSet) {
      if (!templateCodes.has(code)) {
        return false;
      }
    }
    return true;
  });

  if (eligibleTemplates.length === 0) return [];

  const matchingCodes = [...studentSet].sort();
  const [courses, offerings] = await Promise.all([
    deps.getCourses(matchingCodes),
    deps.getOfferings(academicTermId, matchingCodes),
  ]);

  const results: EligibleDestinationGroup[] = [];
  for (const template of eligibleTemplates) {
    const inspected = inspectAssignments(
      academicTermId,
      matchingCodes,
      template.assignments,
      courses,
      offerings,
    );
    // Complete and valid lecture, tutorial and lab schedule with no clashes or missing sessions
    if (inspected.issues.length === 0) {
      results.push({
        templateId: template._id.toString(),
        groupNumber: template.groupNumber,
        major: template.major,
        semester: template.semester,
        academicTermId: template.academicTermId,
        courseCodes: matchingCodes,
        sessions: inspected.sessions,
        daysOff: inspected.daysOff,
      });
    }
  }

  return results.sort((a, b) =>
    a.groupNumber.localeCompare(b.groupNumber, undefined, { numeric: true }),
  );
}

export type ScheduleCourseCodeReference =
  | "standard-schedule-template"
  | "student-schedule-required-courses"
  | "student-schedule-assignments";

/** Internal domain lookup; the calling workflow owns authorization and visibility. */
/** Current-term selected load: assigned courses plus required codes, counted once. */
export async function getCurrentTermCreditLoad(studentUserId: string): Promise<{
  academicTermId: string | null;
  totalCreditHours: number;
  courseCodes: string[];
}> {
  const student = await getScheduleStudent(studentUserId);
  if (!student?.currentAcademicTermId) {
    return { academicTermId: null, totalCreditHours: 0, courseCodes: [] };
  }
  const record = await getStoredStudentSchedule(studentUserId, student.currentAcademicTermId);
  const courseCodes = [
    ...new Set([
      ...(record?.assignments.map((assignment) => assignment.courseCode) ?? []),
      ...(record?.requiredCourseCodes ?? []),
    ]),
  ];
  if (courseCodes.length === 0) {
    return {
      academicTermId: student.currentAcademicTermId,
      totalCreditHours: 0,
      courseCodes: [],
    };
  }
  const courses = await getCoursesByCodes(courseCodes);
  const hours = new Map(courses.map((course) => [course.code, course.creditHours]));
  let totalCreditHours = 0;
  for (const courseCode of courseCodes) {
    const creditHours = hours.get(courseCode);
    if (creditHours == null || !Number.isInteger(creditHours) || creditHours < 1) {
      throw new Error(`Current schedule course ${courseCode} has no catalogue credit hours.`);
    }
    totalCreditHours += creditHours;
  }
  return {
    academicTermId: student.currentAcademicTermId,
    totalCreditHours,
    courseCodes,
  };
}

export async function getStoredStudentSchedule(studentUserId: string, academicTermId: string) {
  return StudentSchedule.findOne({ studentUserId, academicTermId }).lean();
}

export async function findScheduleCourseCodeReference(
  courseCode: string,
  session: ClientSession | null = null,
): Promise<ScheduleCourseCodeReference | null> {
  const template = StandardScheduleTemplate.exists({ "assignments.courseCode": courseCode });
  if (await (session ? template.session(session) : template)) return "standard-schedule-template";
  const required = StudentSchedule.exists({ requiredCourseCodes: courseCode });
  if (await (session ? required.session(session) : required))
    return "student-schedule-required-courses";
  const assigned = StudentSchedule.exists({ "assignments.courseCode": courseCode });
  if (await (session ? assigned.session(session) : assigned)) return "student-schedule-assignments";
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

  return withOfferingMutation(academicTermId, async (session) => {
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

    const courseCodes = template.assignments.map((assignment) => assignment.courseCode);
    const [courses, offerings] = await Promise.all([
      getCoursesByCodes(courseCodes, session),
      getTermOfferings(academicTermId, courseCodes, session),
    ]);
    const inspected = inspectAssignments(
      academicTermId,
      [],
      template.assignments,
      courses,
      offerings,
    );
    for (const offering of offerings) {
      if (
        !offering.eligibleGroups.some(
          (eligible) =>
            eligible.major === student.major && eligible.semester === student.currentSemester,
        )
      )
        inspected.issues.push(
          `${offering.courseCode}: offering is not eligible for this major and semester.`,
        );
    }
    if (inspected.issues.length) throw new ScheduleAssignmentError(inspected.issues.join(" "), 400);

    const existingSchedule = await StudentSchedule.findOne({
      studentUserId,
      academicTermId,
    })
      .session(session)
      .lean();

    const assignmentKey = (
      assignments: readonly {
        courseCode: string;
        offeringRevision: number;
        slotIds: readonly string[];
      }[],
    ) =>
      JSON.stringify(
        assignments
          .map((assignment) => ({
            courseCode: assignment.courseCode,
            offeringRevision: assignment.offeringRevision,
            slotIds: [...assignment.slotIds].sort(),
          }))
          .sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
      );
    if (
      existingSchedule?.kind === "standard" &&
      existingSchedule.standardTemplateId === template._id.toString() &&
      existingSchedule.groupNumber === groupNumber &&
      existingSchedule.validation?.revision === existingSchedule.revision &&
      existingSchedule.validation.checkedAt &&
      existingSchedule.validation.checkedBy &&
      existingSchedule.validation.blockingIssues.length === 0 &&
      assignmentKey(existingSchedule.assignments) === assignmentKey(template.assignments)
    ) {
      const workflow = await ScheduleWorkflow.findOne({ studentUserId, academicTermId })
        .session(session)
        .lean();
      if (
        scheduleStage(
          "standard",
          existingSchedule._id.toString(),
          existingSchedule.revision,
          workflow?.actions ?? [],
        ) === "processed"
      )
        return existingSchedule;
    }

    const revision = existingSchedule ? existingSchedule.revision + 1 : 1;

    try {
      await moveScheduleGroupSeats({
        academicTermId,
        from: existingSchedule?.assignments ?? [],
        to: template.assignments,
        session,
      });
    } catch (error) {
      if (error instanceof OfferingScheduleCapacityError)
        throw new ScheduleAssignmentError(error.message, 409);
      throw error;
    }

    const checkedAt = new Date();

    const schedule = await StudentSchedule.findOneAndUpdate(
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
            revision,
            checkedAt,
            checkedBy: actorUserId,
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
            sourceId: schedule._id.toString(),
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
    return schedule;
  });
}

export class DraftNotReadyError extends Error {
  readonly code = "DRAFT_NOT_READY";
  readonly status = 403;
  constructor(message = "Schedule draft is not yet ready for student review.") {
    super(message);
    this.name = "DraftNotReadyError";
  }
}

const dayNumberToName: Record<number, (typeof scheduleDays)[number]> = {
  6: "Saturday",
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
};

export async function getStudentSchedule(
  user: { id: string; role: string; name?: string },
  deps = {
    getWeeklySchedule: calendarService.getWeeklySchedule,
    getCourses: getCoursesByCodes,
  },
): Promise<StudentScheduleView> {
  if (user.role !== "normal-student" && user.role !== "advising-student") {
    throw new Error("Only normal and advising students have a registered course schedule.");
  }

  const weekly = await deps.getWeeklySchedule(
    {
      id: user.id,
      role: user.role,
      name: user.name ?? "",
      email: "",
    },
    user.id,
  );

  // Advising rule: Incomplete drafts remain hidden from the student until marked Ready for Student Review
  if (weekly.availability === "not-released") {
    throw new DraftNotReadyError(
      "Your schedule draft is currently in progress and will become available once marked Ready for Student Review.",
    );
  }

  const student = weekly.student;
  const schedule = weekly.schedule;

  if (weekly.availability !== "available" || !schedule) {
    return {
      studentUserId: user.id,
      studentId: student.studentId ?? null,
      studentName: student.fullName,
      studentRole: user.role,
      academicTermId: schedule?.term?.id ?? "",
      scheduleGroupId: schedule?.groupNumber ?? null,
      status:
        schedule?.workflow?.status ??
        (user.role === "normal-student" ? "not-assigned" : "not-started"),
      totalCreditHours: 0,
      registeredCourses: [],
    };
  }

  const sessions = schedule.sessions;
  const distinctCodes = [...new Set(sessions.map((s) => s.courseCode))].sort();
  const courses = await deps.getCourses(distinctCodes);
  const coursesByCode = new Map(courses.map((c) => [c.code, c]));

  const registeredCourses: RegisteredCourse[] = distinctCodes.map((code) => {
    const course = coursesByCode.get(code);
    const courseSessions = sessions.filter((s) => s.courseCode === code);

    const slots: ScheduleSlot[] = courseSessions.map((s) => ({
      type: s.component as "lecture" | "tutorial" | "lab",
      groupNumber: String(s.groupNumber),
      sessionNumber: s.sessionNumber,
      day: dayNumberToName[s.day] ?? "Sunday",
      startTime: s.startTime,
      endTime: s.endTime,
      room: s.room,
      instructor: s.instructor ?? null,
    }));
    const lecture = slots.find((slot) => slot.type === "lecture") ?? null;
    const tutorial = slots.find((slot) => slot.type === "tutorial") ?? null;
    const lab = slots.find((slot) => slot.type === "lab") ?? null;

    const creditHours = course?.creditHours ?? 3;
    const courseTitle = course?.name ?? courseSessions[0]?.courseName ?? code;
    const courseType = (course?.courseType as "core" | "elective" | "huma") ?? "core";

    return {
      courseCode: code,
      courseTitle,
      creditHours,
      courseType,
      lecture,
      tutorial,
      lab,
      slots,
    };
  });

  const totalCreditHours = registeredCourses.reduce((sum, c) => sum + c.creditHours, 0);

  return {
    studentUserId: user.id,
    studentId: student.studentId ?? null,
    studentName: student.fullName,
    studentRole: user.role,
    academicTermId: schedule.term.id,
    scheduleGroupId: schedule.groupNumber ?? null,
    status: schedule.workflow.status,
    totalCreditHours,
    registeredCourses,
  };
}

export async function getRegisteredCourseDetails(
  user: { id: string; role: string; name?: string },
  courseCode: string,
  deps?: {
    getWeeklySchedule: typeof calendarService.getWeeklySchedule;
    getCourses: typeof getCoursesByCodes;
  },
): Promise<RegisteredCourse | null> {
  const schedule = await getStudentSchedule(user, deps);
  const normalizedTarget = courseCode.replace(/\s+/g, "").toUpperCase();
  const course = schedule.registeredCourses.find(
    (c) => c.courseCode.replace(/\s+/g, "").toUpperCase() === normalizedTarget,
  );
  return course ?? null;
}

export { listOpenAdvisingSchedules } from "./reminder-query.js";
export { recordScheduleActivity } from "./activity-recording.js";
export {
  createAdvisingDraftSchedule,
  DraftScheduleCreationError,
} from "./draft-schedule-creation.js";
export { saveAdvisingDraftSchedule, DraftScheduleSaveError } from "./draft-schedule-save.js";
export {
  assertMarketplaceScheduleReady,
  buildMarketplaceDestinationTimetable,
  isProcessedStandardSchedule,
  type MarketplaceScheduleSnapshot,
} from "./marketplace-validation-service.js";
