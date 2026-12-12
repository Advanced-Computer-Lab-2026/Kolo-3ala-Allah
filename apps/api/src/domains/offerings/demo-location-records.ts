import type { ClientSession } from "mongoose";
import { CourseOffering } from "./model.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";

/** Offline migration boundary: complete slots are retained for conditional writes. */
export async function readDemoLocationOfferings(session: ClientSession | null = null) {
  return CourseOffering.find({}).sort({ _id: 1 }).session(session).lean();
}
export type DemoLocationOffering = Awaited<ReturnType<typeof readDemoLocationOfferings>>[number];
export function readOfferingRoomLabels(session: ClientSession) {
  return CourseOffering.distinct("slots.room").session(session);
}
export async function writeDemoLocations(
  offering: DemoLocationOffering,
  locations: ReadonlyMap<string, string>,
  session: ClientSession,
  initialize = false,
) {
  // Only the initializer's newly inserted, unused offering can retain revision 1.
  if (
    initialize &&
    (offering.revision !== 1 || offering.slots.some((slot) => slot.assignedStudentCount))
  )
    throw new Error("Initial demo locations require a new, unused offering.");
  const slots = offering.slots.map((slot) => ({
    ...slot,
    room: locations.get(slot.id) ?? slot.room,
  }));
  if (!slots.some((slot, index) => slot.room !== offering.slots[index]!.room)) return false;
  const result = await CourseOffering.updateOne(
    { _id: offering._id, seedTag: demoSeedTag, revision: offering.revision, slots: offering.slots },
    { $set: { slots }, ...(initialize ? {} : { $inc: { revision: 1 } }) },
    { session, runValidators: true },
  );
  if (result.matchedCount !== 1) throw new Error("Demo offering changed; preview again.");
  return true;
}
