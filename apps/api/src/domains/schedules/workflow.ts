import {
  normalScheduleActions,
  advisingScheduleActions,
  type StudentType,
  type ScheduleAction,
  type ScheduleSummary,
} from "./contract.js";

export function deriveScheduleStatus(
  studentType: StudentType,
  actions: readonly { action: ScheduleAction; occurredAt: Date }[],
): ScheduleSummary {
  const allowed: readonly string[] =
    studentType === "normal-student" ? normalScheduleActions : advisingScheduleActions;
  const latest = actions.at(-1);
  if (actions.some(({ action }) => !allowed.includes(action)))
    throw new Error("Workflow action does not match student type.");
  return {
    status: latest?.action ?? (studentType === "normal-student" ? "not-assigned" : "not-started"),
    blockingStep: null,
    updatedAt: latest?.occurredAt.toISOString() ?? null,
  };
}
