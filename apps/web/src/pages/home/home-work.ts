import type { paths } from "../../shared/api/schema";

type Role =
  paths["/api/accounts/session"]["get"]["responses"][200]["content"]["application/json"]["user"]["role"];

export type HomeRole = Role;

export function isStudentRole(role: Role | undefined) {
  return role === "normal-student" || role === "advising-student";
}

type Term = paths["/api/terms"]["get"]["responses"][200]["content"]["application/json"][number];

/** The term running now, otherwise the next one to start; null when neither exists. */
export function relevantTerm<T extends Pick<Term, "startsAt" | "endsAt">>(
  terms: readonly T[],
  now: Date,
): { term: T; current: boolean } | null {
  const time = now.getTime();
  const current = terms.find(
    (term) => Date.parse(term.startsAt) <= time && time <= Date.parse(term.endsAt),
  );
  if (current) return { term: current, current: true };
  const next = terms
    .filter((term) => Date.parse(term.startsAt) > time)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  return next ? { term: next, current: false } : null;
}

/** Students on the pending-work list that have an open request or a blocking step. */
export function countStudentsNeedingAction(
  students: readonly { requests: readonly unknown[]; schedule: { blockingStep: string | null } }[],
) {
  return students.filter((student) => student.requests.length > 0 || student.schedule.blockingStep)
    .length;
}
