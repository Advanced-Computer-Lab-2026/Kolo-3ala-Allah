export const normalScheduleActions = [
  "schedule-assigned",
  "swap-request-open",
  "swap-completed",
  "swap-withdrawn",
  "swap-expired",
] as const;
export const advisingScheduleActions = [
  "draft",
  "ready-for-student-review",
  "change-request-pending",
  "pending-approval",
  "awaiting-payment-choice",
  "deferred-to-next-installment",
  "ready-to-process",
  "processed",
  "reopened",
] as const;
export const scheduleStatuses = [
  "not-assigned",
  "not-started",
  ...normalScheduleActions,
  ...advisingScheduleActions,
] as const;
export type StudentType = "normal-student" | "advising-student";
export type ScheduleAction =
  | (typeof normalScheduleActions)[number]
  | (typeof advisingScheduleActions)[number];

export function deriveScheduleStatus(
  studentType: StudentType,
  actions: readonly { action: ScheduleAction; occurredAt: Date }[],
): { status: (typeof scheduleStatuses)[number]; updatedAt: string | null } {
  const allowed: readonly string[] =
    studentType === "normal-student" ? normalScheduleActions : advisingScheduleActions;
  const latest = actions.at(-1);
  if (actions.some(({ action }) => !allowed.includes(action)))
    throw new Error("Workflow action does not match student type.");
  return {
    status: latest?.action ?? (studentType === "normal-student" ? "not-assigned" : "not-started"),
    updatedAt: latest?.occurredAt.toISOString() ?? null,
  };
}
