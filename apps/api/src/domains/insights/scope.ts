import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "../accounts/model.js";
import type { CurrentAccount } from "../accounts/service.js";
import {
  insightsStaffRoles,
  type InsightsFilterQuery,
  type InsightsScopeType,
  type InsightsStaffRole,
  type NormalizedInsightsFilters,
} from "./contract.js";

export class InsightsAccessError extends Error {
  constructor(
    public readonly status: 403 | 404,
    message: string,
  ) {
    super(message);
    this.name = "InsightsAccessError";
  }
}

export function isInsightsStaffRole(role: unknown): role is InsightsStaffRole {
  return typeof role === "string" && (insightsStaffRoles as readonly string[]).includes(role);
}

/** Open decision default: Advisors, Coordinators, and Administrators may regenerate analyses. */
export function canRegenerateInsights(role: unknown): boolean {
  return isInsightsStaffRole(role);
}

export function isInsightsStudentRole(
  role: unknown,
): role is "normal-student" | "advising-student" {
  return role === "normal-student" || role === "advising-student";
}

export function normalizeInsightsFilters(filters?: InsightsFilterQuery): NormalizedInsightsFilters {
  const major = filters?.major?.trim() ? filters.major.trim().toUpperCase() : null;
  const semester =
    typeof filters?.semester === "number" && Number.isInteger(filters.semester)
      ? filters.semester
      : null;
  const studentType = filters?.studentType ?? null;
  const academicTermId = filters?.academicTermId?.trim() || null;
  return { major, semester, studentType, academicTermId };
}

export function buildGroupScopeKey(
  caller: { id: string; role: InsightsStaffRole },
  filters: NormalizedInsightsFilters,
): string {
  // Each advisor has an isolated cache key tied to their userId; never shared across advisors.
  const principal = caller.role === "advisor" ? `advisor:${caller.id}` : caller.role;
  const parts = [
    principal,
    `major=${filters.major ?? "*"}`,
    `semester=${filters.semester ?? "*"}`,
    `studentType=${filters.studentType ?? "*"}`,
    `term=${filters.academicTermId ?? "*"}`,
  ];
  return parts.join("|");
}

export function buildStudentScopeKey(
  caller: { id: string; role: InsightsStaffRole },
  studentUserId: string,
): string {
  const principal = caller.role === "advisor" ? `advisor:${caller.id}` : caller.role;
  return `${principal}|student=${studentUserId}`;
}

export function scopeMetadataForRole(role: InsightsStaffRole): {
  scopeType: InsightsScopeType;
  label: string;
} {
  switch (role) {
    case "advisor":
      return {
        scopeType: "advisor-assigned",
        label: "Your assigned students",
      };
    case "coordinator":
      return {
        scopeType: "all-students",
        label: "All students (normal and advising)",
      };
    case "administrator":
      return {
        scopeType: "university",
        label: "Whole university",
      };
  }
}

export type ResolvedInsightsScope = {
  callerId: string;
  callerRole: InsightsStaffRole;
  scopeType: InsightsScopeType;
  label: string;
  filters: NormalizedInsightsFilters;
  scopeKey: string;
  /** Student user IDs within the caller's role scope BEFORE optional filters. */
  roleScopeStudentUserIds: string[];
  /** Student user IDs after applying role scope AND narrowing filters. Never widens scope. */
  allowedStudentUserIds: string[];
  totalScopeStudentCount: number;
};

export type ScopeResolutionDeps = {
  findRoleScopeStudents: (caller: { id: string; role: InsightsStaffRole }) => Promise<
    Array<{
      userId: string;
      studentType: "normal-student" | "advising-student";
      major: string | null;
      currentSemester: number | null;
    }>
  >;
  findStudentByIdentifier: (identifier: string) => Promise<{
    userId: string;
    studentId: string | null;
    fullName: string;
    studentType: "normal-student" | "advising-student";
    assignedAdvisorId: string | null;
    major: string | null;
    currentSemester: number | null;
    academicStanding: "good-academic-standing" | "probation" | null;
  } | null>;
};

const defaultScopeDeps: ScopeResolutionDeps = {
  async findRoleScopeStudents(caller) {
    if (caller.role === "advisor") {
      // Least privilege: Advisors can ONLY access students assigned to them (assignedAdvisorId).
      const assignedProfiles = await StudentProfile.find({ assignedAdvisorId: caller.id })
        .select("userId major currentSemester")
        .lean();
      if (assignedProfiles.length === 0) return [];
      const validUserIds = assignedProfiles
        .map((p) => p.userId)
        .filter((id) => Types.ObjectId.isValid(id));
      if (validUserIds.length === 0) return [];
      const users = await AccountIdentity.find({
        _id: { $in: validUserIds },
        role: { $in: ["normal-student", "advising-student"] },
      })
        .select("_id role")
        .lean();
      const roleByUserId = new Map(
        users.map((u) => [u._id.toString(), u.role as "normal-student" | "advising-student"]),
      );
      return assignedProfiles.flatMap((profile) => {
        const studentType = roleByUserId.get(profile.userId);
        if (!studentType) return [];
        return [
          {
            userId: profile.userId,
            studentType,
            major: profile.major ?? null,
            currentSemester: profile.currentSemester ?? null,
          },
        ];
      });
    }

    // Coordinator (all students, normal and advising) and Administrator (whole university)
    const users = await AccountIdentity.find({
      role: { $in: ["normal-student", "advising-student"] },
    })
      .select("_id role")
      .lean();
    if (users.length === 0) return [];
    const userIds = users.map((u) => u._id.toString());
    const profiles = await StudentProfile.find({ userId: { $in: userIds } })
      .select("userId major currentSemester")
      .lean();
    const profileByUserId = new Map(profiles.map((p) => [p.userId, p]));
    return users.map((u) => {
      const userId = u._id.toString();
      const profile = profileByUserId.get(userId);
      return {
        userId,
        studentType: u.role as "normal-student" | "advising-student",
        major: profile?.major ?? null,
        currentSemester: profile?.currentSemester ?? null,
      };
    });
  },

  async findStudentByIdentifier(identifier) {
    const trimmed = identifier.trim();
    if (!trimmed) return null;

    let user = Types.ObjectId.isValid(trimmed)
      ? await AccountIdentity.findById(trimmed).select("_id name role").lean()
      : null;
    let profile = user
      ? await StudentProfile.findOne({ userId: user._id.toString() })
          .select("userId studentId assignedAdvisorId major currentSemester academicStanding")
          .lean()
      : null;

    if (!user) {
      profile = await StudentProfile.findOne({ studentId: trimmed })
        .select("userId studentId assignedAdvisorId major currentSemester academicStanding")
        .lean();
      if (profile && Types.ObjectId.isValid(profile.userId)) {
        user = await AccountIdentity.findById(profile.userId).select("_id name role").lean();
      }
    }

    if (
      !user ||
      !user.name ||
      (user.role !== "normal-student" && user.role !== "advising-student")
    ) {
      return null;
    }

    return {
      userId: user._id.toString(),
      studentId: profile?.studentId ?? null,
      fullName: user.name,
      studentType: user.role,
      assignedAdvisorId: profile?.assignedAdvisorId ?? null,
      major: profile?.major ?? null,
      currentSemester: profile?.currentSemester ?? null,
      academicStanding:
        (profile?.academicStanding as "good-academic-standing" | "probation" | undefined) ?? null,
    };
  },
};

/**
 * Resolves the caller's allowed student set strictly from the authenticated session.
 * Filters narrow the scope and can never widen it.
 */
export async function resolveInsightsScope(
  caller: Pick<CurrentAccount, "id" | "role">,
  rawFilters?: InsightsFilterQuery,
  deps: Pick<ScopeResolutionDeps, "findRoleScopeStudents"> = defaultScopeDeps,
): Promise<ResolvedInsightsScope> {
  if (!isInsightsStaffRole(caller.role)) {
    throw new InsightsAccessError(
      403,
      "Academic insights are restricted to advisors, coordinators, and administrators.",
    );
  }

  const filters = normalizeInsightsFilters(rawFilters);
  const { scopeType, label } = scopeMetadataForRole(caller.role);
  const scopedStudents = await deps.findRoleScopeStudents({
    id: caller.id,
    role: caller.role,
  });

  const roleScopeStudentUserIds = [...new Set(scopedStudents.map((s) => s.userId))].sort();

  const filtered = scopedStudents.filter((student) => {
    if (filters.studentType && student.studentType !== filters.studentType) return false;
    if (filters.major && (student.major?.trim().toUpperCase() ?? null) !== filters.major)
      return false;
    if (filters.semester !== null && student.currentSemester !== filters.semester) return false;
    return true;
  });

  const allowedStudentUserIds = [...new Set(filtered.map((s) => s.userId))].sort();

  return {
    callerId: caller.id,
    callerRole: caller.role,
    scopeType,
    label,
    filters,
    scopeKey: buildGroupScopeKey({ id: caller.id, role: caller.role }, filters),
    roleScopeStudentUserIds,
    allowedStudentUserIds,
    totalScopeStudentCount: roleScopeStudentUserIds.length,
  };
}

export type ResolvedStudentInsightsAccess = {
  callerId: string;
  callerRole: InsightsStaffRole;
  scopeType: InsightsScopeType;
  scopeKey: string;
  student: {
    id: string;
    studentId: string | null;
    fullName: string;
    studentType: "normal-student" | "advising-student";
    major: string | null;
    currentSemester: number | null;
    academicStanding: "good-academic-standing" | "probation" | null;
  };
};

/**
 * Enforces least-privilege access for per-student insights and recommendations.
 * Advisors can only access students assigned to them (`assignedAdvisorId === caller.id`).
 */
export async function assertStaffCanAccessStudent(
  caller: Pick<CurrentAccount, "id" | "role">,
  studentIdentifier: string,
  deps: Pick<ScopeResolutionDeps, "findStudentByIdentifier"> = defaultScopeDeps,
): Promise<ResolvedStudentInsightsAccess> {
  if (!isInsightsStaffRole(caller.role)) {
    throw new InsightsAccessError(
      403,
      "Student academic recommendations are restricted to authorized staff.",
    );
  }

  const record = await deps.findStudentByIdentifier(studentIdentifier);
  if (!record) {
    throw new InsightsAccessError(404, "Student not found.");
  }

  if (caller.role === "advisor" && record.assignedAdvisorId !== caller.id) {
    throw new InsightsAccessError(
      403,
      "You can only view academic recommendations for students assigned to you.",
    );
  }

  const { scopeType } = scopeMetadataForRole(caller.role);
  return {
    callerId: caller.id,
    callerRole: caller.role,
    scopeType,
    scopeKey: buildStudentScopeKey({ id: caller.id, role: caller.role }, record.userId),
    student: {
      id: record.userId,
      studentId: record.studentId,
      fullName: record.fullName,
      studentType: record.studentType,
      major: record.major,
      currentSemester: record.currentSemester,
      academicStanding: record.academicStanding,
    },
  };
}
