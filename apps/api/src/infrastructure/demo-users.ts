import type { Auth } from "./auth.js";
import {
  demoUsers,
  demoEmail,
  demoSeedTag,
  legacyDemoEmails,
  type DemoUser,
} from "./demo-fixtures.js";

const seedTag = demoSeedTag;

export async function getTaggedDemoIdentityIds(auth: Auth): Promise<string[]> {
  const { adapter } = await auth.$context;
  const records = await adapter.findMany<{ id: string }>({
    model: "user",
    where: [{ field: "seedTag", value: seedTag }],
  });
  return records.map(({ id }) => id);
}
export async function findTaggedDemoUser(auth: Auth, key: string) {
  const fixture = demoUsers.find((user) => user.key === key);
  if (!fixture) return null;
  const context = await auth.$context;
  const email = demoEmail(fixture);
  const current = await context.internalAdapter.findUserByEmail(email);
  const found =
    current && (current.user as { seedTag?: string }).seedTag === seedTag
      ? current
      : await findLegacyTaggedUser(auth, fixture);
  return found && (found.user as { seedTag?: string }).seedTag === seedTag ? found.user : null;
}

async function findLegacyTaggedUser(auth: Auth, fixture: DemoUser) {
  const context = await auth.$context;
  for (const email of legacyDemoEmails(fixture)) {
    const found = await context.internalAdapter.findUserByEmail(email);
    if (found && (found.user as { seedTag?: string }).seedTag === seedTag) return found;
  }
  return null;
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
    let existingUser = (await context.internalAdapter.findUserByEmail(email))?.user;
    if (!existingUser && mode === "create") {
      const legacy = await findLegacyTaggedUser(auth, fixture);
      if (legacy) {
        existingUser = await context.internalAdapter.updateUser(legacy.user.id, { email });
        await context.internalAdapter.deleteVerificationByIdentifier(
          `forget-password-otp-${legacy.user.email}`,
        );
      }
    }
    if (mode === "delete") {
      if (existingUser && (existingUser as { seedTag?: string }).seedTag === seedTag) {
        await context.internalAdapter.deleteUser(existingUser.id);
        await context.internalAdapter.deleteVerificationByIdentifier(
          `forget-password-otp-${email}`,
        );
        console.log(`Deleted ${email}`);
      } else {
        const legacy = await findLegacyTaggedUser(auth, fixture);
        if (legacy) {
          await context.internalAdapter.deleteUser(legacy.user.id);
          await context.internalAdapter.deleteVerificationByIdentifier(
            `forget-password-otp-${legacy.user.email}`,
          );
        }
      }
      continue;
    }
    if (existingUser) {
      if ((existingUser as { seedTag?: string }).seedTag === seedTag)
        await context.internalAdapter.updateUser(existingUser.id, { name: fixture.name });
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
    const current = await context.internalAdapter.findUserByEmail(demoEmail(fixture));
    const found =
      current && (current.user as { seedTag?: string }).seedTag === seedTag
        ? current
        : await findLegacyTaggedUser(auth, fixture);
    const user =
      found && (found.user as { seedTag?: string }).seedTag === seedTag ? found.user : null;
    if (user) entries.push({ fixture, user });
  }
  return entries;
}
