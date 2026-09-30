import type { Auth } from "./auth.js";
import { roles } from "../domains/accounts/contract.js";

const seedTag = "chronos-auth-demo-v1";
export async function findTaggedDemoUser(auth: Auth, role: (typeof roles)[number]) {
  const context = await auth.$context;
  const email = `chronos.${role}@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`;
  const found = await context.internalAdapter.findUserByEmail(email);
  return found && (found.user as { seedTag?: string }).seedTag === seedTag ? found.user : null;
}

export async function provisionDemoUsers(auth: Auth, mode: "create" | "delete", password?: string) {
  const context = await auth.$context;
  if (mode === "create" && (!password || password.length < 8 || password.length > 128))
    throw new Error("Set SEED_USER_PASSWORD to 8–128 characters.");
  for (const role of roles) {
    const email = `chronos.${role}@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`;
    const existing = await context.internalAdapter.findUserByEmail(email);
    if (mode === "delete") {
      if (existing && (existing.user as { seedTag?: string }).seedTag === seedTag) {
        await context.internalAdapter.deleteUser(existing.user.id);
        await context.internalAdapter.deleteVerificationByIdentifier(
          `forget-password-otp-${email}`,
        );
        console.log(`Deleted ${email}`);
      }
      continue;
    }
    if (existing) {
      console.log(`Skipped existing ${email}`);
      continue;
    }
    const demoUserNames: Record<(typeof roles)[number], string> = {
      administrator: "Chronos Administrator",
      coordinator: "Chronos Coordinator",
      advisor: "Academic Advisor",
      "normal-student": "Omar Ahmed",
      "advising-student": "Mohamed Salah",
    };
    const user = await context.internalAdapter.createUser(
      {
        email,
        name: demoUserNames[role],
        emailVerified: true,
        role,
        active: true,
        seedTag,
      },
      { method: "admin" },
    );
    try {
      await context.internalAdapter.createAccount({
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: await context.password.hash(password!),
      });
    } catch (error) {
      await context.internalAdapter.deleteUser(user.id);
      throw error;
    }
    console.log(`Created ${email}`);
  }
}
