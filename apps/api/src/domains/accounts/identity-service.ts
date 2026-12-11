import { Types } from "mongoose";
import { AccountIdentity } from "./model.js";
import type { ClientSession } from "mongoose";

/** Serialize advisor eligibility with concurrent account role/activity changes. */
export async function claimActiveAdvisor(userId: string, session: ClientSession) {
  if (!Types.ObjectId.isValid(userId)) return null;
  const user = await AccountIdentity.findOneAndUpdate(
    { _id: userId, role: "advisor", active: true, advisorMembershipActive: { $ne: false } },
    { $inc: { advisorEligibilityVersion: 1 } },
    { session, returnDocument: "after" },
  )
    .select("name email role active")
    .lean();
  if (!user?.name || !user.email) return null;
  return { id: userId, name: user.name, email: user.email, role: "advisor", active: true };
}

export async function getHallApprovalStaffIds(session: ClientSession) {
  const users = await AccountIdentity.find({
    active: true,
    role: { $in: ["administrator", "coordinator"] },
  })
    .select("_id")
    .session(session)
    .lean();
  return users.map((user) => user._id.toString());
}

export async function claimHallApprover(userId: string, session: ClientSession) {
  if (!Types.ObjectId.isValid(userId)) return false;
  const result = await AccountIdentity.updateOne(
    { _id: userId, active: true, role: { $in: ["administrator", "coordinator"] } },
    { $inc: { advisorEligibilityVersion: 1 } },
    { session },
  );
  return result.matchedCount === 1;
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

/** Public advisor view for other domains; never exposes the account model or auth fields. */
export async function getAcademicAdvisorIdentity(userId: string) {
  if (!Types.ObjectId.isValid(userId)) return null;
  const user = await AccountIdentity.findById(userId)
    .select("name email role active advisorMembershipActive")
    .lean();
  if (
    user?.role !== "advisor" ||
    user.active !== true ||
    user.advisorMembershipActive === false ||
    !user.name ||
    !user.email
  ) {
    return null;
  }
  return { id: user._id.toString(), fullName: user.name, email: user.email };
}

/** Batch identity lookup for advising-student request summaries; excludes auth fields. */
export async function getAdvisingStudentIdentityMap(userIds: readonly string[]) {
  const validIds = [...new Set(userIds.filter((id) => Types.ObjectId.isValid(id)))];
  if (validIds.length === 0) return new Map<string, { fullName: string }>();

  const users = await AccountIdentity.find({
    _id: { $in: validIds },
    role: "advising-student",
  })
    .select("_id name")
    .lean();

  return new Map(
    users.flatMap((user) =>
      user.name ? [[user._id.toString(), { fullName: user.name }] as const] : [],
    ),
  );
}
