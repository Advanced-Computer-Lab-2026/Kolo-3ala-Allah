import mongoose, { Schema, type ClientSession } from "mongoose";

const mutationSchema = new Schema({
  _id: { type: String, required: true },
  version: { type: Number, default: 0 },
});
const CourseCatalogueMutation = mongoose.model("CourseCatalogueMutation", mutationSchema);

export async function withCourseCatalogueMutation<T>(
  mutate: (session: ClientSession) => Promise<T>,
): Promise<T> {
  try {
    await CourseCatalogueMutation.updateOne(
      { _id: "catalogue" },
      { $setOnInsert: { version: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000))
      throw error;
  }
  return mongoose.connection.transaction(async (session) => {
    await CourseCatalogueMutation.updateOne(
      { _id: "catalogue" },
      { $inc: { version: 1 } },
      { session },
    );
    return mutate(session);
  });
}
