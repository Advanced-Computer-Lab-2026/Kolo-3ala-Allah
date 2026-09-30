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
