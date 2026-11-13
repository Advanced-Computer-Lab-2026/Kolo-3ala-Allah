import { Types, type ClientSession } from "mongoose";
import type { CurrentAccount } from "./profile-service.js";
import { AccountIdentity, StudentProfile } from "./model.js";

/** A transaction may touch the profile to serialize review against Advisor reassignment. */
export async function getRequestReviewStudent(
  profileId: Types.ObjectId,
  caller: CurrentAccount,
  session: ClientSession | null = null,
) {
  if (caller.role !== "advisor" && caller.role !== "coordinator") return null;
  const filter = {
    _id: profileId,
    ...(caller.role === "advisor" ? { assignedAdvisorId: caller.id } : {}),
  };
  const query = session
    ? StudentProfile.findOneAndUpdate(
        filter,
        { $inc: { __v: 1 } },
        {
          session,
          returnDocument: "after",
          timestamps: false,
        },
      )
    : StudentProfile.findOne(filter);
  const profile = await query.select("userId studentId currentAcademicTermId").lean();
  if (!profile || !Types.ObjectId.isValid(profile.userId)) return null;
  const identity = await AccountIdentity.findOne({
    _id: new Types.ObjectId(profile.userId),
    role: "advising-student",
  })
    .select("name")
    .session(session)
    .lean();
  if (!identity?.name) return null;
  return {
    userId: profile.userId,
    studentId: profile.studentId,
    fullName: identity.name,
    currentAcademicTermId: profile.currentAcademicTermId,
  };
}
