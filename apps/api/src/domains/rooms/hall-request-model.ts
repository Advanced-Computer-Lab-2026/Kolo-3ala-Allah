import mongoose, { Schema } from "mongoose";
const schema = new Schema(
  {
    organizerName: { type: String, default: null },
    organizerEmail: { type: String, default: null },
    organizerId: { type: String, required: true },
    eventId: { type: String, ref: "Event" },
    roomId: { type: String, required: true },
    roomCode: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    purpose: { type: String, required: true },
    attendance: { type: Number, required: true },
    requestKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "withdrawn"],
      default: "pending",
      required: true,
    },
    revision: { type: Number, default: 1 },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
    reason: { type: String, default: null },
    reservationId: { type: String, default: null },
  },
  { timestamps: true },
);
schema.index({ organizerId: 1, requestKey: 1 }, { unique: true });
schema.index({ organizerId: 1, status: 1, startsAt: 1 });
schema.index({ status: 1, startsAt: 1, _id: 1 });
schema.index({ eventId: 1, createdAt: -1, _id: -1 });
export const HallRequest = mongoose.model("HallRequest", schema);
