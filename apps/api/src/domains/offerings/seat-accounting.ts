import type { ClientSession } from "mongoose";
import { getTermScheduleSeatUsage } from "../schedules/seat-references.js";
import { CourseOffering } from "./model.js";

/** Caller must hold the term mutation lock. Counters include draft and released records. */
export async function reconcileTermScheduleSeats(academicTermId: string, session: ClientSession) {
  const usage = await getTermScheduleSeatUsage(academicTermId, session);
  const offerings = await CourseOffering.find({ academicTermId }).session(session).lean();
  for (const offering of offerings) {
    const counts = usage.get(offering.courseCode);
    for (const slot of offering.slots) {
      const count = counts?.get(slot.id) ?? 0;
      if (slot.assignedStudentCount === count) continue;
      await CourseOffering.updateOne(
        { _id: offering._id, "slots.id": slot.id },
        { $set: { "slots.$.assignedStudentCount": count } },
        { session },
      );
    }
  }
}
