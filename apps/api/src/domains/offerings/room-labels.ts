import { CourseOffering } from "./model.js";

/** Catalogue discovery only: includes drafts, without changing any teaching records. */
export async function listTeachingRoomLabels(): Promise<string[]> {
  return CourseOffering.distinct("slots.room");
}

/** Offline naming audit only. This read does not normalize or modify live teaching. */
export async function listTeachingRoomNamingRecords() {
  const records = await CourseOffering.find({})
    .select(
      "academicTermId courseCode revision seedTag slots.id slots.room slots.groupNumber slots.component slots.day slots.startTime slots.endTime",
    )
    .sort({ academicTermId: 1, courseCode: 1, _id: 1 })
    .lean();
  return records.map((record) => ({
    offeringId: record._id.toString(),
    academicTermId: record.academicTermId,
    courseCode: record.courseCode,
    revision: record.revision,
    seedTag: record.seedTag ?? null,
    slots: record.slots.map((slot) => ({
      id: slot.id,
      room: slot.room,
      groupNumber: slot.groupNumber,
      component: slot.component,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  }));
}
