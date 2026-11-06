import { randomUUID } from "node:crypto";
import type { AdvisingReason } from "./contract.js";
import { AccountIdentity, StudentProfile } from "./model.js";

let nextStudentNumber = 10000;

/** Test fixture only: an active advisor account. */
export async function createAdvisorFixture(name: string) {
  const advisor = await AccountIdentity.create({
    name,
    email: `advisor.${randomUUID().slice(0, 8)}@guc.edu.eg`,
    role: "advisor",
    active: true,
  });
  return advisor._id.toString();
}

/** Test fixture only: an active student account with its academic profile. */
export async function createStudentFixture(input: {
  name: string;
  role?: "advising-student" | "normal-student";
  major?: string | null;
  assignedAdvisorId?: string | null;
  advisingReasons?: AdvisingReason[];
  currentAcademicTermId?: string | null;
  academicStanding?: "good-academic-standing" | "probation";
  currentSemester?: number;
}) {
  const role = input.role ?? "advising-student";
  const user = await AccountIdentity.create({
    name: input.name,
    email: `student.${randomUUID().slice(0, 8)}@student.guc.edu.eg`,
    role,
    active: true,
  });
  const userId = user._id.toString();
  await StudentProfile.create({
    userId,
    studentId: `64-${nextStudentNumber++}`,
    faculty: "MET",
    major: input.major ?? null,
    currentSemester: input.currentSemester ?? 5,
    academicStanding: input.academicStanding ?? "good-academic-standing",
    assignedAdvisorId: input.assignedAdvisorId ?? null,
    advisingReasons: input.advisingReasons ?? [],
    currentAcademicTermId: input.currentAcademicTermId ?? null,
  });
  return userId;
}
