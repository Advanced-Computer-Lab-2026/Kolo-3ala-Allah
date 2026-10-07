import type { RosterStudent } from "../accounts/roster-service.js";
import { getAllStudents, searchAdvisingStudents as searchStudents } from "../accounts/service.js";

export type AdvisingStudent = RosterStudent;

export async function getAdvisingStudents(): Promise<AdvisingStudent[]> {
  return getAllStudents({ studentType: "advising-student" });
}

export async function searchAdvisingStudentRoster(query: string): Promise<AdvisingStudent[]> {
  return searchStudents(query);
}
