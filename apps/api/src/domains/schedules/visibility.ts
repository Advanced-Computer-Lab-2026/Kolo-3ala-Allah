import type { StudentType } from "./contract.js";

export function canViewScheduleStudent(
  role: string,
  callerId: string,
  studentId: string,
  studentType: StudentType,
) {
  if (role === "normal-student" || role === "advising-student") return callerId === studentId;
  if (role === "administrator" || role === "coordinator") return true;
  return role === "advisor" && studentType === "advising-student";
}

export type ReleaseAction = {
  action: string;
  sourceId: string;
  revision?: number | null;
  actorRole?: string | null;
};

export function scheduleStage(
  kind: string,
  id: string,
  revision: number,
  actions: readonly ReleaseAction[],
) {
  // Reopening or returning to draft revokes the previous release, even if an old
  // review/processing event remains in the history.
  const transitions =
    kind === "standard"
      ? ["schedule-assigned", "swap-completed"]
      : ["draft", "reopened", "ready-for-student-review", "processed"];
  const latest = actions.filter((a) => transitions.includes(a.action)).at(-1);
  if (!latest || latest.sourceId !== id || latest.revision !== revision) return "draft" as const;
  if (kind === "standard") return "processed" as const;
  if (latest.actorRole !== "advisor" && latest.actorRole !== "coordinator") return "draft" as const;
  return latest.action === "processed"
    ? ("processed" as const)
    : latest.action === "ready-for-student-review"
      ? ("review-ready" as const)
      : ("draft" as const);
}
