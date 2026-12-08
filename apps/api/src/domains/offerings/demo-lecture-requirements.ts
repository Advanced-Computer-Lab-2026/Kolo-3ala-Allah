import type { ClientSession } from "mongoose";
import { CourseOffering } from "./model.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";

/** Public read for demo inventory sizing; does not assign or relocate lessons. */
export async function getDemoLectureRequirements(session: ClientSession | null = null) {
  const records = await CourseOffering.find({ seedTag: demoSeedTag, "slots.component": "lecture" })
    .select("academicTermId courseCode slots")
    .sort({ academicTermId: 1, courseCode: 1, _id: 1 })
    .session(session)
    .lean();
  return records.flatMap((record) =>
    record.slots
      .filter((slot) => slot.component === "lecture")
      .map((slot) => ({
        offeringId: record._id.toString(),
        academicTermId: record.academicTermId,
        courseCode: record.courseCode,
        slotId: slot.id,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        capacity: Math.max(slot.maximumCapacity, slot.assignedStudentCount),
      })),
  );
}
export type DemoLectureRequirement = Awaited<ReturnType<typeof getDemoLectureRequirements>>[number];
