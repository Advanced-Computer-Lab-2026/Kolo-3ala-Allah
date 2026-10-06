import type { RosterStudent } from "../accounts/roster-service.js";
import { getAllStudents } from "../accounts/service.js";

export type AdvisingStudent = RosterStudent;

export async function getAdvisingStudents(): Promise<AdvisingStudent[]> {
  return getAllStudents({ studentType: "advising-student" });
}
