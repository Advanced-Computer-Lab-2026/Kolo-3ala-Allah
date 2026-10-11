import { Types } from "mongoose";
import type { z } from "zod";
import { AccountIdentity } from "./model.js";

export type AccountStatusUpdate = z.infer<typeof import("./contract.js").accountStatusUpdateSchema>;
export type AccountStatus = z.infer<typeof import("./contract.js").accountStatusSchema>;

export async function setAccountStatus(
  userId: string,
  update: AccountStatusUpdate,
): Promise<AccountStatus | null> {
  if (!Types.ObjectId.isValid(userId)) return null;

  const user = await AccountIdentity.findByIdAndUpdate(
    userId,
    { $set: { active: update.active } },
    { returnDocument: "after", runValidators: true },
  )
    .select("name email role active")
    .lean();

  if (!user?.name || !user.email || !user.role) return null;

  return {
    id: user._id.toString(),
    fullName: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.active === true ? "active" : "inactive",
  };
}
