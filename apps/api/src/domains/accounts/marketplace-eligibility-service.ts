import { Types, type ClientSession } from "mongoose";
import { canAuthenticate } from "./policy.js";
import { AccountIdentity, StudentProfile } from "./model.js";

export type MarketplaceStudentEligibility = {
  userId: string;
  profileId: Types.ObjectId;
  major: string;
  currentSemester: number;
  currentAcademicTermId: string;
  enrollmentStatus: "active";
  studyGroup: string | null;
};

export type MarketplaceEligibilityFailure = {
  userId?: string | undefined;
  profileId?: string | undefined;
  reason: string;
};

/**
 * Session-aware eligibility for Smart Schedule Swap Marketplace participants.
 * Reuses canonical account activation, role and university email rules plus the
 * existing StudentProfile enrollmentStatus policy (active | inactive).
 */
export async function assertMarketplaceStudentEligibility(
  input: {
    userId?: string | undefined;
    profileId?: Types.ObjectId | string | undefined;
    expectedAcademicTermId?: string | undefined;
  },
  session: ClientSession | null = null,
): Promise<
  | { ok: true; value: MarketplaceStudentEligibility }
  | { ok: false; failure: MarketplaceEligibilityFailure }
> {
  let profile =
    input.profileId && Types.ObjectId.isValid(String(input.profileId))
      ? await StudentProfile.findById(input.profileId).session(session).lean()
      : null;

  if (!profile && input.userId) {
    profile = await StudentProfile.findOne({ userId: input.userId }).session(session).lean();
  }

  if (!profile) {
    return {
      ok: false,
      failure: {
        userId: input.userId,
        profileId: input.profileId ? String(input.profileId) : undefined,
        reason: "Student profile not found.",
      },
    };
  }

  if (input.userId && profile.userId !== input.userId) {
    return {
      ok: false,
      failure: {
        userId: input.userId,
        profileId: profile._id.toString(),
        reason: "Account and student profile do not correspond.",
      },
    };
  }

  if (!Types.ObjectId.isValid(profile.userId)) {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Student profile references an invalid account.",
      },
    };
  }

  const account = await AccountIdentity.findById(profile.userId)
    .select("name email role active")
    .session(session)
    .lean();

  if (!account?.email || !account.role) {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Account identity not found.",
      },
    };
  }

  if (account.active !== true || !canAuthenticate({ ...account, email: account.email })) {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Account is inactive or not allowed to authenticate.",
      },
    };
  }

  if (account.role !== "normal-student") {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Only normal students may participate in the marketplace.",
      },
    };
  }

  if (profile.enrollmentStatus !== "active") {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Student enrollment is inactive.",
      },
    };
  }

  if (!profile.major || !profile.currentAcademicTermId) {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Student profile is missing major or academic term.",
      },
    };
  }

  if (
    input.expectedAcademicTermId &&
    profile.currentAcademicTermId !== input.expectedAcademicTermId
  ) {
    return {
      ok: false,
      failure: {
        userId: profile.userId,
        profileId: profile._id.toString(),
        reason: "Student is not enrolled in the expected academic term.",
      },
    };
  }

  return {
    ok: true,
    value: {
      userId: profile.userId,
      profileId: profile._id,
      major: profile.major,
      currentSemester: profile.currentSemester,
      currentAcademicTermId: profile.currentAcademicTermId,
      enrollmentStatus: "active",
      studyGroup: profile.studyGroup ?? null,
    },
  };
}

/** Batch eligibility for marketplace candidate generation. */
export async function filterMarketplaceEligibleProfiles(
  profileIds: readonly (Types.ObjectId | string)[],
  expectedAcademicTermId: string,
  session: ClientSession | null = null,
): Promise<{
  eligibleByProfileId: Map<string, MarketplaceStudentEligibility>;
  ineligibleUserIds: string[];
}> {
  const eligibleByProfileId = new Map<string, MarketplaceStudentEligibility>();
  const ineligibleUserIds: string[] = [];
  const unique = [...new Set(profileIds.map((id) => String(id)))].filter((id) =>
    Types.ObjectId.isValid(id),
  );

  for (const profileId of unique) {
    const result = await assertMarketplaceStudentEligibility(
      { profileId, expectedAcademicTermId },
      session,
    );
    if (result.ok) {
      eligibleByProfileId.set(profileId, result.value);
    } else if (result.failure.userId) {
      ineligibleUserIds.push(result.failure.userId);
    }
  }

  return { eligibleByProfileId, ineligibleUserIds };
}

/**
 * Synchronize StudentProfile.studyGroup with authoritative schedule group membership.
 * Call inside the same transaction as schedule group mutations.
 */
export async function syncStudentStudyGroup(
  profileId: Types.ObjectId | string,
  groupNumber: string,
  session: ClientSession,
) {
  await StudentProfile.updateOne(
    { _id: profileId },
    { $set: { studyGroup: groupNumber } },
    { session, runValidators: true },
  );
}
