import { getAcademicTerm } from "../terms/service.js";
import { CourseOffering } from "../offerings/model.js";
import { Course } from "../courses/model.js";
import { getCoursesByCodes } from "../courses/service.js";

export async function getEligibleCourses(studentUserId: string, academicTermId: string) {
  const profile = await StudentProfile.findOne({ userId: studentUserId }).lean();
  if (!profile) throw new Error("Student profile not found");

  const term = await getAcademicTerm(academicTermId);
  if (!term) throw new Error("Academic term not found");

  const completedCourseCodes = new Set(profile.completedCourses.map((c) => c.courseCode));
  const courses = await Course.find().lean();

  const eligible = courses.filter((course) => {
    // 1. Exclude completed courses
    if (completedCourseCodes.has(course.code)) return false;

    // 2. Exclude courses not offered in selected season
    if (!course.offeringSeasons.includes(term.season)) return false;

    // 3. Exclude courses with unmet prerequisites
    if (!course.prerequisites.every((p) => completedCourseCodes.has(p))) return false;

    return true;
  });

  // 4. Final filter: must have a published offering for student's major/semester in this term
  const eligibleWithOfferings = [];
  for (const course of eligible) {
    const offering = await CourseOffering.findOne({
      academicTermId,
      courseCode: course.code,
      published: true,
      eligibleGroups: { $elemMatch: { major: profile.major, semester: profile.currentSemester } },
    }).lean();

    if (offering) {
      eligibleWithOfferings.push({
        code: course.code,
        name: course.name,
        creditHours: course.creditHours,
      });
    }
  }

  return eligibleWithOfferings;
}
export {
  getAccountIdentity,
  getAcademicAdvisorIdentity,
  getAdvisingStudentIdentityMap,
} from "./identity-service.js";
export {
  getScheduleStudent,
  getScheduleStudents,
  getReferencedAcademicTermIds,
  type ScheduleStudent,
} from "./schedule-context.js";
export {
  getOwnProfile,
  getStudentProfile,
  hasCompletedCourseReference,
  type Profile,
  type CurrentAccount,
} from "./profile-service.js";
export {
  getAllStudents,
  getStudentDetails,
  searchAdvisingStudents,
  findAdvisingStudentProfileIdsBySearch,
  findStudentUserIdsByProfile,
  findAssignedAdvisingStudentProfileIds,
  listAdvisingStudentMajors,
  type RosterStudent,
  type RosterFilter,
  type StudentDetails,
  type StudentProfileFilter,
} from "./roster-service.js";
export {
  AdvisorServiceError,
  getAdvisorCandidate,
  addAdvisor,
  removeAdvisor,
  startAdvisorNotificationWorker,
  retryAdvisorNotifications,
} from "./advisor-service.js";
export {
  AdvisorAssignmentError,
  assignAdvisorToAdvisingStudent,
  listActiveAdvisors,
} from "./advisor-assignment-service.js";

export {
  setAccountStatus,
  type AccountStatus,
  type AccountStatusUpdate,
} from "./account-status-service.js";
