import type { z } from "zod";
import { AccountIdentity, StudentProfile } from "./model.js";
import { getScheduleSummary } from "../schedules/service.js";
import { getAccountIdentity } from "./identity-service.js";
import { studentAcademicFields, advisorView } from "./student-mappers.js";
import { Types } from "mongoose";
import { calculateCreditHourAllowance } from "./academic-policy.js";

export type RosterStudent = z.infer<typeof import("./contract.js").rosterStudentSchema>;

export type RosterFilter = {
  search?: string;
};

export async function getAllStudents(filter?: RosterFilter): Promise<RosterStudent[]> {
  const users = await AccountIdentity.find({
    role: { $in: ["normal-student", "advising-student"] },
  }).lean();
  const profiles = await StudentProfile.find({
    userId: { $in: users.map((u) => u._id.toString()) },
  }).lean();

  // Cache advisors to avoid N+1 queries
  const advisorIds = Array.from(new Set(profiles.map((p) => p.assignedAdvisorId).filter(Boolean)));
  const advisors = await AccountIdentity.find({ _id: { $in: advisorIds } }).lean();
  const advisorMap = new Map(advisors.map((a) => [a._id.toString(), a]));

  const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));
  const result: RosterStudent[] = [];
  for (const user of users) {
    if (!user.name || !user.email) continue;
    const profile = profileMap.get(user._id.toString());
    const advisor = profile?.assignedAdvisorId ? advisorMap.get(profile.assignedAdvisorId) : null;

    result.push({
      id: user._id.toString(),
      fullName: user.name,
      email: user.email,
      studentType: user.role as "normal-student" | "advising-student",
      ...studentAcademicFields(profile),
      assignedAdvisor: advisorView(
        advisor
          ? {
              id: advisor._id.toString(),
              fullName: advisor.name,
              email: advisor.email,
              role: advisor.role,
            }
          : null,
      ),
      schedule: await getScheduleSummary(
        user._id.toString(),
        user.role as "normal-student" | "advising-student",
        profile?.currentAcademicTermId ?? null,
      ),
    });
  }

  const term = filter?.search?.trim().toLowerCase();
  if (term) {
    const alphanumericTerm = term.replace(/[^a-z0-9]/g, "");
    return result.filter((student) => {
      const nameMatch = student.fullName.toLowerCase().includes(term);
      const emailMatch = student.email.toLowerCase().includes(term);
      const studentId = student.studentId?.toLowerCase();
      const idMatch =
        studentId !== undefined &&
        (studentId.includes(term) ||
          (alphanumericTerm.length > 0 &&
            studentId.replace(/[^a-z0-9]/g, "").includes(alphanumericTerm)));
      return nameMatch || emailMatch || idMatch;
    });
  }

  return result;
}

export type StudentDetails = z.infer<typeof import("./contract.js").studentDetailsSchema>;

export async function getStudentDetails(identifier: string): Promise<StudentDetails | null> {
  let user = Types.ObjectId.isValid(identifier)
    ? await AccountIdentity.findById(identifier).lean()
    : null;

  let profile = null;
  if (user) {
    profile = await StudentProfile.findOne({ userId: user._id.toString() }).lean();
  } else {
    profile = await StudentProfile.findOne({ studentId: identifier }).lean();
    if (profile) {
      user = await AccountIdentity.findById(profile.userId).lean();
    }
  }

  if (!user?.name || !user.email) return null;
  if (user.role !== "normal-student" && user.role !== "advising-student") return null;

  const advisor = profile?.assignedAdvisorId
    ? await getAccountIdentity(profile.assignedAdvisorId)
    : null;

  return {
    id: user._id.toString(),
    fullName: user.name,
    email: user.email,
    studentType: user.role,
    ...studentAcademicFields(profile),
    faculty: profile?.faculty ?? null,
    creditHourAllowance: calculateCreditHourAllowance(
      profile?.currentSemester,
      profile?.academicStanding,
    ),
    gpa: profile?.gpa ?? null,
    studyGroup: profile?.studyGroup ?? null,
    enrollmentStatus: (profile?.enrollmentStatus as "active" | "inactive") ?? null,
    assignedAdvisor: advisorView(advisor),
    advisingReasons: profile?.advisingReasons ?? [],
    schedule: await getScheduleSummary(
      user._id.toString(),
      user.role,
      profile?.currentAcademicTermId ?? null,
    ),
  };
}
