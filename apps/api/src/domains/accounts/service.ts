import type { z } from "zod";
import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "./model.js";
import type { profileSchema } from "./contract.js";
import type { roles } from "./policy.js";
import { getScheduleSummary } from "../schedules/service.js";

export type Profile = z.infer<typeof profileSchema>;
export type CurrentAccount = {
  id: string;
  name: string;
  email: string;
  role: (typeof roles)[number];
};

export async function getOwnProfile(user: CurrentAccount): Promise<Profile> {
  const base = { id: user.id, fullName: user.name, email: user.email, role: user.role };
  if (user.role !== "normal-student" && user.role !== "advising-student")
    return { ...base, student: null };
  const record = await StudentProfile.findOne({ userId: user.id }).lean();
  const advisor =
    user.role === "advising-student" && record?.assignedAdvisorId
      ? await getAccountIdentity(record.assignedAdvisorId)
      : null;
  return {
    ...base,
    student: {
      studentType: user.role,
      studentId: record?.studentId ?? null,
      faculty: record?.faculty ?? null,
      major: record?.major ?? null,
      currentSemester: record?.currentSemester ?? null,
      academicStanding: record?.academicStanding ?? null,
      assignedAdvisor:
        advisor?.role === "advisor"
          ? { id: advisor.id, fullName: advisor.fullName, email: advisor.email }
          : null,
      schedule: await getScheduleSummary(user.id, user.role, record?.currentAcademicTermId ?? null),
    },
  };
}

// Public identity lookup for backend integrations; never returns credentials.
export async function getAccountIdentity(userId: string) {
  if (!Types.ObjectId.isValid(userId)) return null;
  const user = await AccountIdentity.findById(userId).select("name email role active").lean();
  if (!user?.name || !user.email || !user.role) return null;
  return {
    id: userId,
    fullName: user.name,
    email: user.email,
    role: user.role,
    active: user.active === true,
  };
}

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

  const result: RosterStudent[] = [];
  for (const user of users) {
    if (!user.name || !user.email) continue;
    const profile = profiles.find((p) => p.userId === user._id.toString());
    const advisor = profile?.assignedAdvisorId ? advisorMap.get(profile.assignedAdvisorId) : null;

    result.push({
      id: user._id.toString(),
      fullName: user.name,
      email: user.email,
      studentType: user.role as "normal-student" | "advising-student",
      studentId: profile?.studentId ?? null,
      major: profile?.major ?? null,
      currentSemester: profile?.currentSemester ?? null,
      academicStanding: profile?.academicStanding ?? null,
      assignedAdvisor:
        advisor?.role === "advisor" && advisor.name && advisor.email
          ? {
              id: advisor._id.toString(),
              fullName: advisor.name,
              email: advisor.email,
            }
          : null,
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
    studentId: profile?.studentId ?? null,
    faculty: profile?.faculty ?? null,
    major: profile?.major ?? null,
    currentSemester: profile?.currentSemester ?? null,
    academicStanding: profile?.academicStanding ?? null,
    gpa: profile?.gpa ?? null,
    studyGroup: profile?.studyGroup ?? null,
    enrollmentStatus: (profile?.enrollmentStatus as "active" | "inactive") ?? null,
    assignedAdvisor:
      advisor?.role === "advisor" && advisor.fullName && advisor.email
        ? {
            id: advisor.id,
            fullName: advisor.fullName,
            email: advisor.email,
          }
        : null,
    advisingReasons: profile?.advisingReasons ?? [],
    schedule: await getScheduleSummary(
      user._id.toString(),
      user.role,
      profile?.currentAcademicTermId ?? null,
    ),
  };
}

export async function getStudentProfile(userId: string) {
  return StudentProfile.findOne({ userId }).lean();
}
