import type { ClientSession } from "mongoose";
import { StudentSchedule } from "./model.js";

/** Public persisted seat usage for the offerings domain's accounting backfill. */
export async function getTermScheduleSeatUsage(academicTermId: string, session: ClientSession) {
  const schedules = await StudentSchedule.find({ academicTermId }).session(session).lean();
  const usage = new Map<string, Map<string, number>>();
  for (const schedule of schedules) {
    const studentSeats = new Map<string, Set<string>>();
    for (const assignment of schedule.assignments) {
      const slots = studentSeats.get(assignment.courseCode) ?? new Set<string>();
      for (const slotId of assignment.slotIds) slots.add(slotId);
      studentSeats.set(assignment.courseCode, slots);
    }
    for (const [code, slots] of studentSeats) {
      const counts = usage.get(code) ?? new Map<string, number>();
      for (const slotId of slots) counts.set(slotId, (counts.get(slotId) ?? 0) + 1);
      usage.set(code, counts);
    }
  }
  return usage;
}
