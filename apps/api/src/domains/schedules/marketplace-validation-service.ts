import { Types, type ClientSession } from "mongoose";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings } from "../offerings/service.js";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "./model.js";
import { inspectAssignments } from "./validation.js";
import { scheduleStage } from "./visibility.js";
import type { CalendarSession } from "./calendar-contract.js";

export type MarketplaceScheduleSnapshot = {
  scheduleId: string;
  revision: number;
  groupNumber: string;
  standardTemplateId: string;
  requiredCourseCodes: string[];
  assignments: { courseCode: string; offeringRevision: number; slotIds: string[] }[];
};

function assignmentKey(
  assignments: readonly {
    courseCode: string;
    offeringRevision: number;
    slotIds: readonly string[];
  }[],
) {
  return JSON.stringify(
    assignments
      .map((assignment) => [
        assignment.courseCode,
        assignment.offeringRevision,
        [...assignment.slotIds].sort(),
      ])
      .sort(([left], [right]) => String(left).localeCompare(String(right))),
  );
}

function courseCodeSet(codes: readonly string[]) {
  return [...new Set(codes)].sort();
}

export function isProcessedStandardSchedule(
  schedule: {
    _id: Types.ObjectId | string;
    kind: string;
    revision: number;
    validation?: {
      revision?: number | null;
      checkedAt?: Date | null;
      checkedBy?: string | null;
      blockingIssues?: string[];
    } | null;
  },
  workflow: { actions: Parameters<typeof scheduleStage>[3] } | null | undefined,
) {
  return Boolean(
    schedule.kind === "standard" &&
    workflow &&
    scheduleStage(
      "standard",
      typeof schedule._id === "string" ? schedule._id : schedule._id.toString(),
      schedule.revision,
      workflow.actions,
    ) === "processed" &&
    schedule.validation?.revision === schedule.revision &&
    schedule.validation.checkedAt &&
    schedule.validation.checkedBy &&
    (schedule.validation.blockingIssues?.length ?? 0) === 0,
  );
}

/**
 * Validate a Normal Student's processed standard schedule for marketplace participation.
 * Reuses inspectAssignments for completeness, slot references and timetable conflicts.
 */
export async function assertMarketplaceScheduleReady(
  input: {
    studentUserId: string;
    academicTermId: string;
    expectedScheduleId?: string | undefined;
    expectedRevision?: number | undefined;
    expectedGroupNumber?: string | undefined;
    expectedTemplateId?: string | undefined;
    major: string;
    semester: number;
  },
  session: ClientSession | null = null,
): Promise<{ ok: true; value: MarketplaceScheduleSnapshot } | { ok: false; reason: string }> {
  const schedule = await StudentSchedule.findOne({
    studentUserId: input.studentUserId,
    academicTermId: input.academicTermId,
  })
    .session(session)
    .lean();

  if (!schedule) {
    return { ok: false, reason: "Student schedule not found." };
  }

  const workflow = await ScheduleWorkflow.findOne({
    studentUserId: input.studentUserId,
    academicTermId: input.academicTermId,
  })
    .session(session)
    .lean();

  if (!isProcessedStandardSchedule(schedule, workflow)) {
    return { ok: false, reason: "Student must have a processed standard schedule." };
  }

  if (!schedule.groupNumber || !schedule.standardTemplateId) {
    return { ok: false, reason: "Student schedule is missing group membership." };
  }

  if (input.expectedScheduleId && schedule._id.toString() !== input.expectedScheduleId) {
    return { ok: false, reason: "Student schedule identity changed." };
  }
  if (input.expectedRevision !== undefined && schedule.revision !== input.expectedRevision) {
    return { ok: false, reason: "Student schedule revision changed." };
  }
  if (input.expectedGroupNumber && schedule.groupNumber !== input.expectedGroupNumber) {
    return { ok: false, reason: "Student schedule group changed." };
  }
  if (input.expectedTemplateId && schedule.standardTemplateId !== input.expectedTemplateId) {
    return { ok: false, reason: "Student schedule template changed." };
  }

  const template = await StandardScheduleTemplate.findById(schedule.standardTemplateId)
    .session(session)
    .lean();
  if (
    !template?.published ||
    template.academicTermId !== input.academicTermId ||
    template.major !== input.major ||
    template.semester !== input.semester ||
    template.groupNumber !== schedule.groupNumber ||
    assignmentKey(template.assignments) !== assignmentKey(schedule.assignments)
  ) {
    return { ok: false, reason: "Published standard schedule template is invalid." };
  }

  const required = courseCodeSet(schedule.requiredCourseCodes);
  const assigned = courseCodeSet(schedule.assignments.map((item) => item.courseCode));
  if (
    required.length === 0 ||
    required.length !== assigned.length ||
    !required.every((code, index) => code === assigned[index])
  ) {
    return { ok: false, reason: "Schedule course set is incomplete or inconsistent." };
  }

  const [courses, offerings] = await Promise.all([
    getCoursesByCodes(required, session),
    getTermOfferings(input.academicTermId, required, session),
  ]);

  const inspected = inspectAssignments(
    input.academicTermId,
    required,
    schedule.assignments,
    courses,
    offerings,
  );
  for (const offering of offerings) {
    if (!offering.published) {
      inspected.issues.push(`${offering.courseCode}: offering is not published.`);
    }
    if (
      !offering.eligibleGroups.some(
        (group) => group.major === input.major && group.semester === input.semester,
      )
    ) {
      inspected.issues.push(
        `${offering.courseCode}: offering is not eligible for this major and semester.`,
      );
    }
    const assignment = schedule.assignments.find((item) => item.courseCode === offering.courseCode);
    if (assignment && assignment.offeringRevision !== offering.revision) {
      inspected.issues.push(`${offering.courseCode}: offering revision is stale.`);
    }
  }

  if (inspected.issues.length > 0) {
    return { ok: false, reason: inspected.issues.join(" ") };
  }

  return {
    ok: true,
    value: {
      scheduleId: schedule._id.toString(),
      revision: schedule.revision,
      groupNumber: schedule.groupNumber,
      standardTemplateId: schedule.standardTemplateId,
      requiredCourseCodes: required,
      assignments: schedule.assignments.map((assignment) => ({
        courseCode: assignment.courseCode,
        offeringRevision: assignment.offeringRevision,
        slotIds: [...assignment.slotIds],
      })),
    },
  };
}

/** Build an anonymized destination weekly timetable from a published template. */
export async function buildMarketplaceDestinationTimetable(
  input: {
    academicTermId: string;
    templateId: string;
    major: string;
    semester: number;
  },
  session: ClientSession | null = null,
): Promise<
  | {
      ok: true;
      value: {
        groupNumber: string;
        sessions: CalendarSession[];
        daysOff: number[];
      };
    }
  | { ok: false; reason: string }
> {
  if (!Types.ObjectId.isValid(input.templateId)) {
    return { ok: false, reason: "Invalid destination template." };
  }

  const template = await StandardScheduleTemplate.findById(input.templateId)
    .session(session)
    .lean();
  if (
    !template?.published ||
    template.academicTermId !== input.academicTermId ||
    template.major !== input.major ||
    template.semester !== input.semester
  ) {
    return { ok: false, reason: "Destination template is not available." };
  }

  const courseCodes = template.assignments.map((assignment) => assignment.courseCode);
  const [courses, offerings] = await Promise.all([
    getCoursesByCodes(courseCodes, session),
    getTermOfferings(input.academicTermId, courseCodes, session),
  ]);
  const inspected = inspectAssignments(
    input.academicTermId,
    courseCodes,
    template.assignments,
    courses,
    offerings,
  );
  if (inspected.issues.length > 0) {
    return { ok: false, reason: inspected.issues.join(" ") };
  }

  return {
    ok: true,
    value: {
      groupNumber: template.groupNumber,
      sessions: inspected.sessions,
      daysOff: inspected.daysOff,
    },
  };
}

export { assignmentKey as marketplaceAssignmentKey, courseCodeSet as marketplaceCourseCodeSet };
