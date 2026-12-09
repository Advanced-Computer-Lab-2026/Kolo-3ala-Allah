import mongoose, { Schema } from "mongoose";

const clubSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, default: "", trim: true },
    clubHeadUserId: { type: String, default: null },
    clubHeadName: { type: String, default: null },
    clubHeadStudentId: { type: String, default: null },
  },
  { timestamps: true },
);
clubSchema.index(
  { clubHeadUserId: 1 },
  { unique: true, partialFilterExpression: { clubHeadUserId: { $type: "string" } } },
);
export const Club = mongoose.model("Club", clubSchema);
