import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "./model.js";

export class AdvisorAssignmentError extends Error {
  constructor(
    message: string,
    readonly statusCode: 404 | 409,
  ) {
    super(message);
  }
}

export async function listActiveAdvisors() {
  const advisors = await AccountIdentity.find({ role: "advisor", active: true })
    .select("_id name email")
    .sort({ name: 1 })
    .lean();

  return advisors
    .filter((advisor) => advisor.name && advisor.email)
    .map((advisor) => ({
      id: advisor._id.toString(),
      fullName: advisor.name!,
      email: advisor.email!,
    }));
}

export async function assignAdvisorToAdvisingStudent(studentId: string, advisorId: string) {
  if (!Types.ObjectId.isValid(studentId) || !Types.ObjectId.isValid(advisorId)) {
    throw new AdvisorAssignmentError("Advising student not found.", 404);
  }
  const normalizedStudentId = studentId.toLowerCase();
  const normalizedAdvisorId = advisorId.toLowerCase();

  const [student, advisor] = await Promise.all([
    AccountIdentity.findOne({ _id: normalizedStudentId, role: "advising-student" })
      .select("_id")
      .lean(),
    AccountIdentity.findOne({ _id: normalizedAdvisorId, role: "advisor", active: true })
      .select("_id name email")
      .lean(),
  ]);

  if (!student) throw new AdvisorAssignmentError("Advising student not found.", 404);
  if (!advisor?.name || !advisor.email) {
    throw new AdvisorAssignmentError("Active advisor not found.", 404);
  }

  const profile = await StudentProfile.findOne({ userId: normalizedStudentId })
    .select("assignedAdvisorId advisorHistory")
    .lean();
  if (!profile) throw new AdvisorAssignmentError("Advising student profile not found.", 404);

  const previousAdvisorId = profile.assignedAdvisorId ?? null;
  if (previousAdvisorId === normalizedAdvisorId) {
    return {
      studentId: normalizedStudentId,
      assignedAdvisor: {
        id: advisor._id.toString(),
        fullName: advisor.name,
        email: advisor.email,
      },
      advisorHistory: (profile.advisorHistory ?? []).map((entry) => ({
        advisorId: entry.advisorId,
        changedAt: entry.changedAt.toISOString(),
      })),
    };
  }

  const changedAt = new Date();
  const update: {
    $set: { assignedAdvisorId: string };
    $push?: { advisorHistory: { advisorId: string; changedAt: Date } };
  } = { $set: { assignedAdvisorId: normalizedAdvisorId } };

  if (previousAdvisorId) {
    update.$push = { advisorHistory: { advisorId: previousAdvisorId, changedAt } };
  }

  const updatedProfile = await StudentProfile.findOneAndUpdate(
    { userId: normalizedStudentId, assignedAdvisorId: previousAdvisorId },
    update,
    { new: true, runValidators: true },
  ).lean();

  if (!updatedProfile) {
    throw new AdvisorAssignmentError(
      "The advisor assignment changed while you were editing it. Refresh and try again.",
      409,
    );
  }

  return {
    studentId: normalizedStudentId,
    assignedAdvisor: {
      id: advisor._id.toString(),
      fullName: advisor.name,
      email: advisor.email,
    },
    advisorHistory: (updatedProfile.advisorHistory ?? []).map((entry) => ({
      advisorId: entry.advisorId,
      changedAt: entry.changedAt.toISOString(),
    })),
  };
}
