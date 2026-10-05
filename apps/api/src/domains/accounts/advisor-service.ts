import type { Auth } from "../../infrastructure/auth.js";
import { AccountIdentity } from "./model.js";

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
export async function addAdvisor(auth: Auth, email: string) {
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

  return {
    id: updatedUser.id,
    fullName: updatedUser.name,
    email: updatedUser.email,
  };
}

//Remove existing advisor (w/o deleting account)
export async function removeAdvisor(auth: Auth, email: string) {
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

  return {
    id: updatedUser.id,
    fullName: updatedUser.name,
    email: updatedUser.email,
  };
}
