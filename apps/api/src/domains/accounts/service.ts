// Public account services for routes and other domains.
export { getAccountIdentity } from "./identity-service.js";
export {
  getScheduleStudent,
  getScheduleStudents,
  getReferencedAcademicTermIds,
  type ScheduleStudent,
} from "./schedule-context.js";
export {
  getOwnProfile,
  getStudentProfile,
  type Profile,
  type CurrentAccount,
} from "./profile-service.js";
export {
  getAllStudents,
  getStudentDetails,
  searchAdvisingStudents,
  type RosterStudent,
  type RosterFilter,
  type StudentDetails,
} from "./roster-service.js";
export { getAdvisorCandidate, addAdvisor, removeAdvisor } from "./advisor-service.js";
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
