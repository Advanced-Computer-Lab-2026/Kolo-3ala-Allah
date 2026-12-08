import { calculateCreditHourAllowance } from "../accounts/academic-policy.js";
import { getStudentProfile } from "../accounts/service.js";
import { getMandatoryCourseCandidates } from "../advising/service.js";
import { getActivatedExtraCreditHours } from "../finance/credit-hour-summary.js";
import type { AssignmentInspectionOptions } from "./validation.js";

export async function getDraftAcademicRules(
  student: { id: string; currentSemester: number | null },
  academicTermId: string,
) {
  const [candidates, profile, extraHours] = await Promise.all([
    getMandatoryCourseCandidates(student.id),
    getStudentProfile(student.id),
    getActivatedExtraCreditHours(student.id, academicTermId),
  ]);
  const allowance = calculateCreditHourAllowance(
    student.currentSemester,
    profile?.academicStanding,
  );
  const issues: string[] = [];
  const options: AssignmentInspectionOptions = {};
  if (candidates) options.mandatoryCourseCodes = candidates.candidates.map((c) => c.courseCode);
  else issues.push("Mandatory course requirements could not be verified.");
  if (profile)
    options.completedCourseCodes = (profile.completedCourses ?? []).map((c) => c.courseCode);
  else issues.push("Completed course history could not be verified.");
  if (allowance?.allowedHours !== null && allowance?.allowedHours !== undefined)
    options.maxCreditHours = allowance.allowedHours + extraHours;
  else if (!allowance && student.currentSemester !== 1 && student.currentSemester !== 2)
    issues.push("Allowed credit-hour limit could not be verified.");
  return { options, issues };
}
