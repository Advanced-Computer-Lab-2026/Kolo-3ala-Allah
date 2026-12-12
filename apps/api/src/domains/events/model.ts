import mongoose, { Schema } from "mongoose";

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    ownerUserId: { type: String, required: true },
    seedTag: { type: String },
  },
  { timestamps: true },
);

eventSchema.index({ ownerUserId: 1 });

export const Event = mongoose.model("Event", eventSchema);
