import mongoose, { Schema, type ClientSession } from "mongoose";

const mutationSchema = new Schema({
  _id: { type: String, required: true },
  version: { type: Number, default: 0 },
});
const OfferingTermMutation = mongoose.model("OfferingTermMutation", mutationSchema);

export async function withOfferingMutation<T>(
  academicTermId: string,
  mutate: (session: ClientSession) => Promise<T>,
): Promise<T> {
  try {
    await OfferingTermMutation.updateOne(
      { _id: academicTermId },
      { $setOnInsert: { version: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000))
      throw error;
  }
  return mongoose.connection.transaction(async (session) => {
    // Competing updates in one term retry with a fresh snapshot before checking clashes.
    await OfferingTermMutation.updateOne(
      { _id: academicTermId },
      { $inc: { version: 1 } },
      { session },
    );
    return mutate(session);
  });
}
