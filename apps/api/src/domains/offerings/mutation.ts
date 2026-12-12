import mongoose, { Schema, type ClientSession } from "mongoose";
import {
  ensureCourseCatalogueMutation,
  touchCourseCatalogueMutation,
} from "../courses/mutation.js";
import { reconcileTermScheduleSeats } from "./seat-accounting.js";
import { assertRoomReservationsFitTeaching } from "../rooms/timetable-protection.js";

const mutationSchema = new Schema({
  _id: { type: String, required: true },
  version: { type: Number, default: 0 },
  seatAccountingVersion: { type: Number, default: 0 },
});
const OfferingTermMutation = mongoose.model("OfferingTermMutation", mutationSchema);

export function deleteRetiredOfferingTermMutations(termIds: readonly string[]) {
  return OfferingTermMutation.deleteMany({ _id: { $in: termIds } });
}

/** Offline location correction must not reconcile seats or rewrite enrollment. */
export async function acquireOfferingLocationMutation(
  academicTermId: string,
  session: ClientSession,
) {
  await touchCourseCatalogueMutation(session);
  await OfferingTermMutation.updateOne(
    { _id: academicTermId },
    { $inc: { version: 1 } },
    { session },
  );
}

export async function prepareOfferingTermMutation(academicTermId: string): Promise<void> {
  await ensureCourseCatalogueMutation();
  try {
    await OfferingTermMutation.updateOne(
      { _id: academicTermId },
      { $setOnInsert: { version: 0, seatAccountingVersion: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000))
      throw error;
  }
}

/** Caller must hold a transaction and acquire the course-catalogue lock before this term lock. */
export async function acquireOfferingTermMutation(
  academicTermId: string,
  session: ClientSession,
): Promise<void> {
  await touchCourseCatalogueMutation(session);
  await OfferingTermMutation.updateOne(
    { _id: academicTermId },
    { $inc: { version: 1 } },
    { session },
  );
  const mutation = await OfferingTermMutation.findById(academicTermId).session(session).lean();
  if ((mutation?.seatAccountingVersion ?? 0) < 1) {
    await reconcileTermScheduleSeats(academicTermId, session);
    await OfferingTermMutation.updateOne(
      { _id: academicTermId },
      { $set: { seatAccountingVersion: 1 } },
      { session },
    );
  }
}

export async function withOfferingMutation<T>(
  academicTermId: string,
  mutate: (session: ClientSession) => Promise<T>,
): Promise<T> {
  await prepareOfferingTermMutation(academicTermId);
  return mongoose.connection.transaction(async (session) => {
    // Keep the global catalogue lock first so course rename/delete cannot race term writes.
    await acquireOfferingTermMutation(academicTermId, session);
    // Competing updates in one term retry with a fresh snapshot before checking clashes.
    const result = await mutate(session);
    await assertRoomReservationsFitTeaching(session);
    return result;
  });
}
