import type { ClientSession } from "mongoose";
import { ScheduleWorkflow } from "./model.js";

/** Append an advising action in the caller's transaction with the schedule mutation. */
export async function recordScheduleActivity(
  input: {
    studentUserId: string;
    academicTermId: string;
    action: "processed" | "reopened";
    occurredAt: Date;
    actorUserId: string;
    actorRole: "advisor" | "coordinator" | "administrator";
    actorName: string;
    actorEmail: string;
    sourceId: string;
    revision: number;
    reason?: string;
  },
  session: ClientSession,
) {
  if (input.action === "reopened" && !input.reason?.trim())
    throw new Error("A reopening reason is required.");
  await ScheduleWorkflow.findOneAndUpdate(
    { studentUserId: input.studentUserId, academicTermId: input.academicTermId },
    {
      $setOnInsert: { studentUserId: input.studentUserId, academicTermId: input.academicTermId },
      $addToSet: { actions: { ...input, reason: input.reason?.trim() ?? null } },
    },
    { upsert: true, session, runValidators: true },
  );
}
