import type { Profile } from "./service.js";

type AcademicFields = Pick<
  NonNullable<Profile["student"]>,
  "studentId" | "major" | "currentSemester" | "academicStanding"
>;

export function studentAcademicFields(
  record: Partial<AcademicFields> | null | undefined,
): AcademicFields {
  return {
    studentId: record?.studentId ?? null,
    major: record?.major ?? null,
    currentSemester: record?.currentSemester ?? null,
    academicStanding: record?.academicStanding ?? null,
  };
}

export function advisorView(
  advisor:
    | {
        id: string;
        fullName?: string | null | undefined;
        email?: string | null | undefined;
        role?: string | null | undefined;
        active?: boolean | undefined;
        advisorMembershipActive?: boolean | undefined;
      }
    | null
    | undefined,
) {
  return advisor?.role === "advisor" &&
    advisor.active !== false &&
    advisor.advisorMembershipActive !== false &&
    advisor.fullName &&
    advisor.email
    ? { id: advisor.id, fullName: advisor.fullName, email: advisor.email }
    : null;
}
