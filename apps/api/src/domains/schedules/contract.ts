import { z } from "zod";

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

export const scheduleSummarySchema = z.object({
  status: z.enum(scheduleStatuses),
  blockingStep: z.string().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type ScheduleSummary = z.infer<typeof scheduleSummarySchema>;
