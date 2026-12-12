import mongoose, { Schema } from "mongoose";

const attendeeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: null, trim: true, lowercase: true },
    studentId: { type: String, default: null, trim: true },
    present: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: "addedAt", updatedAt: false } },
);

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    ownerUserId: { type: String, required: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    attendees: { type: [attendeeSchema], default: [] },
    seedTag: { type: String },
  },
  { timestamps: true },
);

eventSchema.index({ ownerUserId: 1 });

export const Event = mongoose.model("Event", eventSchema);
