import type { Auth } from "../../infrastructure/auth.js";
import {
  createAdvisorSystemChangeMailer,
  type AdvisorSystemChange,
} from "../../infrastructure/mail.js";
import { AccountIdentity } from "./model.js";

type AdvisorSystemChangeMailer = (
  email: string,
  fullName: string,
  change: AdvisorSystemChange,
) => Promise<void>;

async function notifyAdvisor(
  email: string,
  fullName: string,
  change: AdvisorSystemChange,
  sendEmail: AdvisorSystemChangeMailer,
) {
  try {
    await sendEmail(email, fullName, change);
  } catch (error) {
    console.error(`Unable to send advisor ${change} notification to ${email}`, error);
  }
}

// Helper method: normalizes and validates advisor email (avoids redundancy)
function normalizeAdvisorEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail.endsWith("@guc.edu.eg")) {
    throw new Error("Invalid advisor GUC email");
  }

  return normalizedEmail;
}

//find a person elgible 4 advisor (does checks)
export async function getAdvisorCandidate(email: string) {
  const normalizedEmail = normalizeAdvisorEmail(email);
  const user = await AccountIdentity.findOne({ email: normalizedEmail });

  if (!user) {
    throw new Error("No account with entered GUC email");
  }

  return {
    fullName: user.name,
  };
}

// Makes an existing user an advisor
export async function addAdvisor(
  auth: Auth,
  email: string,
  sendEmail: AdvisorSystemChangeMailer = createAdvisorSystemChangeMailer(),
) {
  const normalizedEmail = normalizeAdvisorEmail(email);
  const context = await auth.$context;
  const existing = await context.internalAdapter.findUserByEmail(normalizedEmail);

  if (!existing) {
    throw new Error("User does not exist");
  }

  if ((existing.user as { role?: string }).role === "advisor") {
    throw new Error("User is already an advisor");
  }

  const updatedUser = await context.internalAdapter.updateUser(existing.user.id, {
    role: "advisor",
  });

  await notifyAdvisor(updatedUser.email, updatedUser.name, "added", sendEmail);

  return {
    id: updatedUser.id,
    fullName: updatedUser.name,
    email: updatedUser.email,
  };
}

//Remove existing advisor (w/o deleting account)
export async function removeAdvisor(
  auth: Auth,
  email: string,
  sendEmail: AdvisorSystemChangeMailer = createAdvisorSystemChangeMailer(),
) {
  const normalizedEmail = normalizeAdvisorEmail(email);
  const context = await auth.$context;
  const existing = await context.internalAdapter.findUserByEmail(normalizedEmail);

  if (!existing) {
    throw new Error("User does not exist");
  }

  if ((existing.user as { role?: string }).role !== "advisor") {
    throw new Error("User is not an advisor");
  }

  const updatedUser = await context.internalAdapter.updateUser(existing.user.id, { active: false });

  await notifyAdvisor(updatedUser.email, updatedUser.name, "removed", sendEmail);

  return {
    id: updatedUser.id,
    fullName: updatedUser.name,
    email: updatedUser.email,
  };
}
