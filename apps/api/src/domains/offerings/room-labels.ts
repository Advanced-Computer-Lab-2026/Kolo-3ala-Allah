import { CourseOffering } from "./model.js";

/** Catalogue discovery only: includes drafts, without changing any teaching records. */
export async function listTeachingRoomLabels(): Promise<string[]> {
  return CourseOffering.distinct("slots.room");
}
