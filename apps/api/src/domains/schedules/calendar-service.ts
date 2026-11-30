import {
  getScheduleStudent,
  getScheduleStudents,
  type CurrentAccount,
} from "../accounts/service.js";
import { getAcademicTerm } from "../terms/service.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings } from "../offerings/service.js";
import { StudentSchedule, ScheduleWorkflow, StandardScheduleTemplate } from "./model.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";
import { inspectAssignments } from "./validation.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { WeeklySchedule } from "./calendar-contract.js";
import { Types } from "mongoose";
import { calculateCreditHourAllowance } from "../accounts/academic-policy.js";
import { getActivatedExtraCreditHours } from "../finance/credit-hour-summary.js";

export class ScheduleAccessError extends Error {
  constructor(
    public readonly status: 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

type GetMandatoryCourseCandidates =
  typeof import("../advising/service.js").getMandatoryCourseCandidates;

// advising/service also imports the accounts service. A static import here is
// evaluated while accounts/service is still inside its mock factory, so tests
// that replace account lookups keep the real database functions.
async function loadAdvisingCourseRules() {
  return import("../advising/service.js");
}

const defaultCalendarDeps = {
  getStudent: getScheduleStudent,
  listStudents: getScheduleStudents,
  getTerm: getAcademicTerm,
  getCourses: getCoursesByCodes,
  getOfferings: getTermOfferings,
  getMandatoryCandidates: (async (studentUserId: string) =>
    (await loadAdvisingCourseRules()).getMandatoryCourseCandidates(
      studentUserId,
    )) satisfies GetMandatoryCourseCandidates,
  getSchedule: async (studentUserId: string, academicTermId: string) =>
    StudentSchedule.findOne({ studentUserId, academicTermId }).lean(),
  getWorkflow: async (studentUserId: string, academicTermId: string) =>
    ScheduleWorkflow.findOne({ studentUserId, academicTermId }).lean(),
  getTemplate: async (id: string) =>
    Types.ObjectId.isValid(id) ? StandardScheduleTemplate.findById(id).lean() : null,
  getProfile: async (studentId: string) =>
    (await import("../accounts/profile-service.js")).getStudentProfile(studentId),
  getExtraHours: getActivatedExtraCreditHours,
};

export function createCalendarService(overrides: Partial<typeof defaultCalendarDeps> = {}) {
  const deps = { ...defaultCalendarDeps, ...overrides };
  return {
    async listStudents(caller: CurrentAccount) {
      if (!["advisor", "coordinator", "administrator"].includes(caller.role))
        throw new ScheduleAccessError(403, "Staff access required.");
      return deps.listStudents(caller.role === "advisor");
    },
    async getWeeklySchedule(caller: CurrentAccount, studentId: string): Promise<WeeklySchedule> {
      // Reject cross-student requests before any student data is loaded.
      if (caller.role.endsWith("student") && caller.id !== studentId)
        throw new ScheduleAccessError(403, "You may view only your own schedule.");
      const student = await deps.getStudent(studentId);
      if (!student) throw new ScheduleAccessError(404, "Student not found.");
      if (!canViewScheduleStudent(caller.role, caller.id, student.id, student.studentType))
        throw new ScheduleAccessError(
          403,
          "This student's schedule is outside your permitted scope.",
        );
      const base = {
        student: {
          id: student.id,
          fullName: student.fullName,
          studentId: student.studentId,
          studentType: student.studentType,
        },
        schedule: null,
      };
      if (!student.currentAcademicTermId) return { ...base, availability: "no-current-term" };
      const termId = student.currentAcademicTermId;
      const [term, record, workflow] = await Promise.all([
        deps.getTerm(termId),
        deps.getSchedule(student.id, termId),
        deps.getWorkflow(student.id, termId),
      ]);
      if (!term) return { ...base, availability: "no-current-term" };
      if (!record) return { ...base, availability: "no-schedule" };
      const stage = scheduleStage(
        record.kind,
        record._id.toString(),
        record.revision,
        workflow?.actions ?? [],
      );
      const isStudent = caller.role.endsWith("student");
      const kindMatches =
        record.kind === (student.studentType === "normal-student" ? "standard" : "advising");
      if (isStudent && (!kindMatches || stage === "draft"))
        return { ...base, availability: "not-released" };
      const codes = record.assignments.map((a) => a.courseCode);
      const [courses, offerings] = await Promise.all([
        deps.getCourses(codes),
        deps.getOfferings(termId, codes),
      ]);
      const isAdvising = student.studentType === "advising-student" && record.kind === "advising";
      let mandatoryCourseCodes: string[] | undefined;
      let completedCourseCodes: string[] | undefined;
      let maxCreditHours: number | undefined;
      const ruleDataIssues: string[] = [];

      if (isAdvising && (stage === "draft" || stage === "review-ready")) {
        const [candidates, profile, extraHours] = await Promise.all([
          deps.getMandatoryCandidates(student.id),
          deps.getProfile(student.id),
          deps.getExtraHours(student.id, termId),
        ]);
        if (candidates) {
          mandatoryCourseCodes = candidates.candidates.map((c) => c.courseCode);
        } else {
          ruleDataIssues.push("Mandatory course requirements could not be verified.");
        }
        if (profile) {
          completedCourseCodes = (profile.completedCourses ?? []).map((c) => c.courseCode);
          const allowance = calculateCreditHourAllowance(
            student.currentSemester,
            profile.academicStanding,
          );
          if (allowance?.allowedHours !== null && allowance?.allowedHours !== undefined) {
            maxCreditHours = allowance.allowedHours + extraHours;
          }
          if (!allowance && student.currentSemester !== 1 && student.currentSemester !== 2) {
            ruleDataIssues.push("Allowed credit-hour limit could not be verified.");
          }
        } else {
          ruleDataIssues.push("Completed course history could not be verified.");
          if (student.currentSemester !== 1 && student.currentSemester !== 2) {
            ruleDataIssues.push("Allowed credit-hour limit could not be verified.");
          }
        }
      }

      const inspected = inspectAssignments(
        termId,
        record.requiredCourseCodes,
        record.assignments,
        courses,
        offerings,
        {
          ...(mandatoryCourseCodes ? { mandatoryCourseCodes } : {}),
          ...(completedCourseCodes ? { completedCourseCodes } : {}),
          ...(maxCreditHours !== undefined ? { maxCreditHours } : {}),
        },
      );
      const currentValidation =
        record.validation?.revision === record.revision &&
        Boolean(record.validation.checkedAt) &&
        Boolean(record.validation.checkedBy);
      const issues = [
        ...inspected.issues,
        ...ruleDataIssues,
        ...(currentValidation ? (record.validation?.blockingIssues ?? []) : []),
      ];
      if (!kindMatches) issues.push("Schedule type does not match the student.");
      if (
        record.validation?.revision !== record.revision ||
        !record.validation.checkedAt ||
        !record.validation.checkedBy
      )
        issues.push("This schedule revision has no completed academic validation.");
      if (record.kind === "standard") {
        const template = record.standardTemplateId
          ? await deps.getTemplate(record.standardTemplateId)
          : null;
        const assignmentKey = (assignments: typeof record.assignments) =>
          JSON.stringify(
            assignments
              .map((a) => ({
                code: a.courseCode,
                revision: a.offeringRevision,
                slots: [...a.slotIds].sort(),
              }))
              .sort((a, b) => a.code.localeCompare(b.code)),
          );
        if (
          !template?.published ||
          template.academicTermId !== termId ||
          template.groupNumber !== record.groupNumber ||
          template.major !== student.major ||
          template.semester !== student.currentSemester ||
          assignmentKey(template.assignments) !== assignmentKey(record.assignments)
        )
          issues.push("The standard schedule does not match its published group template.");
      }
      if (isStudent && issues.length) return { ...base, availability: "not-released" };
      const showDraftCourses =
        (caller.role === "advisor" || caller.role === "coordinator") &&
        student.studentType === "advising-student" &&
        record.kind === "advising" &&
        stage === "draft";
      const draftCourses = showDraftCourses
        ? await advisingDraftCourses(deps.getCourses, deps.getMandatoryCandidates, record)
        : null;
      const creditHourSummary = showDraftCourses
        ? await advisingDraftCreditHourSummary(
            deps.getProfile,
            deps.getExtraHours,
            student.id,
            termId,
            student.currentSemester,
            record,
            deps.getCourses,
          )
        : null;
      return {
        student: base.student,
        availability: "available",
        schedule: {
          id: record._id.toString(),
          revision: record.revision,
          kind: record.kind,
          stage,
          workflow: deriveScheduleStatus(student.studentType, workflow?.actions ?? []),
          groupNumber: record.groupNumber ?? null,
          term: {
            id: termId,
            name: term.name,
            academicYear: term.academicYear,
            season: term.season,
            timezone: "Africa/Cairo" as const,
            ...(term.advisingDeadline
              ? { advisingDeadline: term.advisingDeadline.toISOString() }
              : {}),
          },
          sessions: inspected.sessions,
          daysOff: inspected.daysOff,
          blockingIssues: [...new Set(issues)],
          updatedAt: record.updatedAt.toISOString(),
          ...(draftCourses ? { courses: draftCourses } : {}),
          ...(creditHourSummary ? { creditHourSummary } : {}),
          ...(isAdvising && record.bachelorProject?.selectedTerm
            ? {
                bachelorProject: {
                  selectedTerm: record.bachelorProject.selectedTerm,
                },
              }
            : {}),
        },
      };
    },
  };
}
async function advisingDraftCourses(
  getCourses: typeof getCoursesByCodes,
  getMandatoryCandidates: GetMandatoryCourseCandidates,
  record: {
    studentUserId: string;
    assignments: { courseCode: string }[];
    requiredCourseCodes: string[];
  },
) {
  const { normalizeCourseCode } = await loadAdvisingCourseRules();
  const candidates = await getMandatoryCandidates(record.studentUserId);
  if (!candidates) return null;
  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const code of [
    ...record.assignments.map((assignment) => assignment.courseCode),
    ...record.requiredCourseCodes,
  ]) {
    const key = normalizeCourseCode(code);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    ordered.push(code.trim().replace(/\s+/g, " "));
  }
  const catalogue = await getCourses(ordered);
  const names = new Map(
    catalogue.map((course) => [normalizeCourseCode(course.code), course.name] as const),
  );
  const mandatory = new Set(
    candidates.candidates.map((candidate) => normalizeCourseCode(candidate.courseCode)),
  );
  return ordered.map((courseCode) => ({
    courseCode,
    courseName: names.get(normalizeCourseCode(courseCode)) || courseCode,
    mandatory: mandatory.has(normalizeCourseCode(courseCode)),
    creditHours:
      catalogue.find(
        (course) => normalizeCourseCode(course.code) === normalizeCourseCode(courseCode),
      )?.creditHours ?? null,
  }));
}

async function advisingDraftCreditHourSummary(
  getProfile: typeof defaultCalendarDeps.getProfile,
  getExtraHours: typeof getActivatedExtraCreditHours,
  studentId: string,
  termId: string,
  semester: number | null,
  record: { assignments: { courseCode: string }[]; requiredCourseCodes: string[] },
  getCourses: typeof getCoursesByCodes,
) {
  const [profile, extraHours] = await Promise.all([
    getProfile(studentId),
    getExtraHours(studentId, termId),
  ]);
  const allowance = calculateCreditHourAllowance(semester, profile?.academicStanding);
  const codes = [
    ...new Set([
      ...record.assignments.map((assignment) => assignment.courseCode),
      ...record.requiredCourseCodes,
    ]),
  ];
  const courses = await getCourses(codes);
  const courseHours = new Map(
    courses.map((course) => [
      course.code.trim().replace(/\s+/g, " ").toUpperCase(),
      course.creditHours,
    ]),
  );
  const selectedHours = codes.reduce(
    (total, code) => total + (courseHours.get(code.trim().replace(/\s+/g, " ").toUpperCase()) ?? 0),
    0,
  );
  const allowedHours = allowance?.allowedHours ?? null;
  return {
    selectedHours,
    allowedHours,
    extraHours,
    remainingHours: allowedHours === null ? null : allowedHours + extraHours - selectedHours,
  };
}

export const calendarService = createCalendarService();
