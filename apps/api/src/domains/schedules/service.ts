import { ScheduleWorkflow, StandardScheduleTemplate } from "./model.js";
import { deriveScheduleStatus } from "./workflow.js";
import type { StudentType, ScheduleSummary } from "./contract.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings } from "../offerings/service.js";
import { inspectAssignments } from "./validation.js";
import type { CalendarSession } from "./calendar-contract.js";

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
