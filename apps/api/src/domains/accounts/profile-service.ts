import type { z } from "zod";
import { StudentProfile } from "./model.js";
import { getScheduleSummary } from "../schedules/service.js";
import { getAccountIdentity } from "./identity-service.js";
import { studentAcademicFields, advisorView } from "./student-mappers.js";
import type { profileSchema } from "./contract.js";
import type { roles } from "./policy.js";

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
      ...studentAcademicFields(record),
      faculty: record?.faculty ?? null,
      assignedAdvisor: advisorView(advisor),
      schedule: await getScheduleSummary(user.id, user.role, record?.currentAcademicTermId ?? null),
    },
  };
}

export async function getStudentProfile(userId: string) {
  return StudentProfile.findOne({ userId }).lean();
}
