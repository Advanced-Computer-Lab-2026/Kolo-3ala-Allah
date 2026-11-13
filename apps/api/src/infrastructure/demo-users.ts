import type { Auth } from "./auth.js";
import { demoUsers, demoEmail, demoSeedTag, type DemoUser } from "./demo-fixtures.js";

const seedTag = demoSeedTag;
export async function findTaggedDemoUser(auth: Auth, key: string) {
  const fixture = demoUsers.find((user) => user.key === key);
  if (!fixture) return null;
  const context = await auth.$context;
  const email = demoEmail(fixture);
  const found = await context.internalAdapter.findUserByEmail(email);
  return found && (found.user as { seedTag?: string }).seedTag === seedTag ? found.user : null;
}

export async function provisionDemoUsers(
  auth: Auth,
  mode: "create" | "delete",
  password?: string,
  fixtures: readonly DemoUser[] = demoUsers,
) {
  const context = await auth.$context;
  if (mode === "create" && (!password || password.length < 8 || password.length > 128))
    throw new Error("Set SEED_USER_PASSWORD to 8–128 characters.");
  for (const fixture of fixtures) {
    const { role } = fixture;
    const email = demoEmail(fixture);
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
      if ((existing.user as { seedTag?: string }).seedTag === seedTag)
        await context.internalAdapter.updateUser(existing.user.id, { name: fixture.name });
      console.log(`Skipped existing ${email}`);
      continue;
    }
    const user = await context.internalAdapter.createUser(
      {
        email,
        name: fixture.name,
        emailVerified: true,
        role,
        active: true,
        advisorMembershipActive: role === "advisor",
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

export async function getTaggedDemoUsers(auth: Auth, fixtures: readonly DemoUser[] = demoUsers) {
  const entries: {
    fixture: DemoUser;
    user: NonNullable<Awaited<ReturnType<typeof findTaggedDemoUser>>>;
  }[] = [];
  for (const fixture of fixtures) {
    const context = await auth.$context;
    const found = await context.internalAdapter.findUserByEmail(demoEmail(fixture));
    const user =
      found && (found.user as { seedTag?: string }).seedTag === seedTag ? found.user : null;
    if (user) entries.push({ fixture, user });
  }
  return entries;
}
