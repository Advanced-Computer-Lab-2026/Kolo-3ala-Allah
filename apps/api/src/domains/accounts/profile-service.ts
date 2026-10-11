import type { z } from "zod";
import type { ClientSession } from "mongoose";
import { AccountIdentity, StudentProfile } from "./model.js";
import { getScheduleSummary } from "../schedules/service.js";
import { studentAcademicFields } from "./student-mappers.js";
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
  const profileQuery = StudentProfile.findOne({ userId: user.id });
  const profileWithAdvisor =
    user.role === "advising-student" && typeof profileQuery.populate === "function"
      ? profileQuery.populate({
          path: "assignedAdvisorId",
          model: AccountIdentity,
          match: { role: "advisor", active: true, advisorMembershipActive: { $ne: false } },
          select: "name email -_id",
        })
      : profileQuery;
  const record = await profileWithAdvisor.lean();
  const advisorReference = record?.assignedAdvisorId as
    | { name?: string | null; email?: string | null }
    | string
    | null
    | undefined;
  const advisorRecord =
    advisorReference && typeof advisorReference === "object"
      ? advisorReference
      : user.role === "advising-student" && typeof advisorReference === "string"
        ? await AccountIdentity.findOne({
            _id: advisorReference,
            role: "advisor",
            active: true,
            advisorMembershipActive: { $ne: false },
          })
            .select("name email -_id")
            .lean()
        : null;
  const advisor =
    advisorRecord?.name && advisorRecord.email
      ? { fullName: advisorRecord.name, email: advisorRecord.email }
      : null;
  return {
    ...base,
    student: {
      studentType: user.role,
      ...studentAcademicFields(record),
      faculty: record?.faculty ?? null,
      assignedAdvisor: advisor,
      schedule: await getScheduleSummary(user.id, user.role, record?.currentAcademicTermId ?? null),
    },
  };
}

export async function getStudentProfile(userId: string) {
  return StudentProfile.findOne({ userId }).lean();
}

/** Checks whether academic history records a completed-course reference. */
export async function hasCompletedCourseReference(courseCode: string, session?: ClientSession) {
  const query = StudentProfile.exists({ "completedCourses.courseCode": courseCode });
  if (session) query.session(session);
  return Boolean(await query);
}
