import { Types } from "mongoose";
import { AccountIdentity } from "./model.js";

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
