import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { StudentProfile } from "../accounts/model.js";
import { marketplaceMatchService } from "./match-service.js";
import {
  SwapMarketplaceMatch,
  SwapMarketplaceRematchJob,
  SwapMarketplaceScanThrottle,
  SwapMatchReservation,
  SwapMatchSuppression,
} from "./match-model.js";
import { SwapRequest } from "./model.js";
import { requestsService } from "./service.js";

/**
 * Smart Schedule Swap Marketplace demo preferences.
 *
 * Circular scenario (enabled with CHRONOS_DEMO_MARKETPLACE_FIXTURES=true):
 * - marketplace-student-a: Group 1 → desires Group 2
 * - marketplace-student-b: Group 2 → desires Group 3
 * - marketplace-student-c: Group 3 → desires Group 1
 *
 * Direct scenario reuses Omar (Group 1 → 2) and Mina (Group 2 → 1) when
 * CHRONOS_DEMO_SWAP_FIXTURES=true, unless those students already have requests.
 *
 * Never overwrites existing non-demo user data. Preferences are created only when
 * the tagged demo student has no SwapRequest yet.
 */

export const marketplaceDemoUsers: DemoUser[] = [
  { key: "marketplace-student-a", role: "normal-student", name: "Layla Farouk" },
  { key: "marketplace-student-b", role: "normal-student", name: "Youssef Mansour" },
  { key: "marketplace-student-c", role: "normal-student", name: "Nour El-Din" },
];

const circularPreferences: Record<string, string[]> = {
  "marketplace-student-a": ["2"],
  "marketplace-student-b": ["3"],
  "marketplace-student-c": ["1"],
};

function warn(step: string, error: unknown) {
  console.log(
    `Skipped marketplace demo ${step}: ${error instanceof Error ? error.message : error}`,
  );
}

export async function deleteDemoMarketplaceMatches(auth: Auth) {
  const tagged = await getTaggedDemoUsers(auth);
  const demoUserIds = tagged
    .filter(
      (entry) =>
        entry.fixture.key.startsWith("marketplace-student-") ||
        entry.fixture.key === "normal-student" ||
        entry.fixture.key === "normal-student-2" ||
        entry.fixture.key === "normal-student-3",
    )
    .map((entry) => entry.user.id);
  if (demoUserIds.length === 0) return;

  const matches = await SwapMarketplaceMatch.find({
    "participants.studentUserId": { $in: demoUserIds },
  })
    .select("_id academicTermId candidateKey preferenceFingerprint")
    .lean();
  const matchIds = matches.map((match) => match._id);
  if (matchIds.length) {
    await SwapMatchReservation.deleteMany({ matchId: { $in: matchIds } });
    await SwapMarketplaceMatch.deleteMany({ _id: { $in: matchIds } });
    await SwapMatchSuppression.deleteMany({
      $or: matches.map((match) => ({
        candidateKey: match.candidateKey,
        preferenceFingerprint: match.preferenceFingerprint,
        academicTermId: match.academicTermId,
      })),
    });
  }
}

export async function deleteRetiredMarketplaceState(
  termIds: readonly string[],
  userIds: readonly string[],
) {
  await Promise.all([
    SwapMarketplaceRematchJob.deleteMany({ academicTermId: { $in: termIds } }),
    SwapMatchSuppression.deleteMany({ academicTermId: { $in: termIds } }),
    SwapMarketplaceScanThrottle.deleteMany({ userId: { $in: userIds } }),
  ]);
}

async function provisionPreference(
  entry: Awaited<ReturnType<typeof getTaggedDemoUsers>>[number] | undefined,
  desiredGroups: string[],
) {
  if (!entry) return;
  const profile = await StudentProfile.findOne({
    userId: entry.user.id,
    seedTag: demoSeedTag,
  })
    .select("_id")
    .lean();
  if (!profile || (await SwapRequest.exists({ requester: profile._id }))) return;
  try {
    await requestsService.createSwapRequest(
      { ...entry.user, role: "normal-student" },
      { desiredGroups },
    );
  } catch (error) {
    warn(`preference for ${entry.fixture.key}`, error);
  }
}

export async function provisionDemoMarketplace(auth: Auth, mode: "create" | "delete") {
  if (mode === "delete") {
    await deleteDemoMarketplaceMatches(auth);
    return;
  }
  if (process.env.CHRONOS_DEMO_MARKETPLACE_FIXTURES !== "true") return;

  const tagged = await getTaggedDemoUsers(auth);
  const byKey = new Map(tagged.map((entry) => [entry.fixture.key, entry]));

  for (const [key, desiredGroups] of Object.entries(circularPreferences)) {
    await provisionPreference(byKey.get(key), desiredGroups);
  }

  // Direct mutual scenario when the swap pair is present and still preference-free.
  if (process.env.CHRONOS_DEMO_SWAP_FIXTURES === "true") {
    await provisionPreference(byKey.get("normal-student"), ["2"]);
    await provisionPreference(byKey.get("normal-student-2"), ["1"]);
  }
  // The same group direction as Mina, with a different course set.
  await provisionPreference(byKey.get("normal-student-3"), ["1"]);

  try {
    await marketplaceMatchService.scanAndProposeMatches();
  } catch (error) {
    warn("automatic match scan", error);
  }
}
