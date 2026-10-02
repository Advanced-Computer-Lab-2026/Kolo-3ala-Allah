import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "./model.js";
import type { StudentType } from "../schedules/contract.js";

export type ScheduleStudent = {
  id: string;
  fullName: string;
  studentId: string | null;
  studentType: StudentType;
  major: string | null;
  currentSemester: number | null;
  currentAcademicTermId: string | null;
};

export async function getScheduleStudent(id: string): Promise<ScheduleStudent | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  const user = await AccountIdentity.findById(id).lean();
  if (!user?.name || (user.role !== "normal-student" && user.role !== "advising-student"))
    return null;
  const profile = await StudentProfile.findOne({ userId: id }).lean();
  return {
    id,
    fullName: user.name,
    studentType: user.role,
    studentId: profile?.studentId ?? null,
    major: profile?.major ?? null,
    currentSemester: profile?.currentSemester ?? null,
    currentAcademicTermId: profile?.currentAcademicTermId ?? null,
  };
}

export async function getScheduleStudents(advisingOnly: boolean) {
  const users = await AccountIdentity.find({
    role: advisingOnly ? "advising-student" : { $in: ["normal-student", "advising-student"] },
  })
    .sort({ name: 1, _id: 1 })
    .lean();
  const profiles = await StudentProfile.find({
    userId: { $in: users.map((u) => u._id.toString()) },
  }).lean();
  const byUser = new Map(profiles.map((p) => [p.userId, p]));
  return users
    .filter((u) => u.name)
    .map((u) => ({
      id: u._id.toString(),
      fullName: u.name!,
      studentId: byUser.get(u._id.toString())?.studentId ?? null,
      studentType: u.role as StudentType,
    }));
}

export async function getReferencedAcademicTermIds() {
  const ids = await StudentProfile.distinct("currentAcademicTermId", {
    currentAcademicTermId: { $ne: null },
  });
  return ids.filter((id): id is string => typeof id === "string");
}
