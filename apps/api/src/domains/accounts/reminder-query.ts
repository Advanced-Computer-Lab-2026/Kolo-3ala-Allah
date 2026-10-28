import { Types, type ClientSession } from "mongoose";
import { AccountIdentity, StudentProfile } from "./model.js";

export async function findReminderRecipients(
  studentUserId: string,
  termId: string,
  session?: ClientSession,
) {
  const profile = await StudentProfile.findOne({
    userId: studentUserId,
    currentAcademicTermId: termId,
    enrollmentStatus: "active",
  })
    .session(session ?? null)
    .lean();
  if (!profile) return null;
  const student = await AccountIdentity.findOne({
    _id: studentUserId,
    role: "advising-student",
    active: true,
  })
    .session(session ?? null)
    .lean();
  if (!student) return null;
  const advisors =
    profile.assignedAdvisorId && Types.ObjectId.isValid(profile.assignedAdvisorId)
      ? [
          {
            _id: new Types.ObjectId(profile.assignedAdvisorId),
            role: "advisor" as const,
            advisorMembershipActive: { $ne: false },
          },
        ]
      : [];
  const recipients = await AccountIdentity.find({
    active: true,
    $or: [{ role: "coordinator" }, ...advisors],
  })
    .session(session ?? null)
    .lean();
  return {
    studentName: student.name ?? profile.studentId,
    studentId: profile.studentId,
    recipientIds: recipients.map((recipient) => recipient._id.toString()),
  };
}
