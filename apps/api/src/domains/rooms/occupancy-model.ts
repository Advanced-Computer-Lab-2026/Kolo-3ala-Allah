import mongoose, { Schema } from "mongoose";

// Legacy read-side occupancy may omit organizer metadata; new bookings always supply it.
const reservationSchema = new Schema(
  {
    roomId: { type: String, required: true },
    organizerId: { type: String, default: null },
    roomCode: { type: String, default: null },
    building: { type: String, default: null },
    purpose: { type: String, default: null },
    attendance: { type: Number, default: null },
    requestKey: { type: String },
    requestHash: { type: String, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: String, default: null },
    cancellationReason: { type: String, default: null },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
      required: true,
    },
  },
  { timestamps: true },
);
reservationSchema.pre("validate", function () {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt)
    this.invalidate("endsAt", "End must follow start.");
});
reservationSchema.index({ roomId: 1, status: 1, startsAt: 1, endsAt: 1 });
reservationSchema.index({ organizerId: 1, status: 1, startsAt: 1, endsAt: 1 });
reservationSchema.index(
  { organizerId: 1, requestKey: 1 },
  { unique: true, partialFilterExpression: { requestKey: { $type: "string" } } },
);
export const RoomReservation = mongoose.model("RoomReservation", reservationSchema);

const blockSchema = new Schema(
  {
    roomId: { type: String, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);
blockSchema.pre("validate", function () {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt)
    this.invalidate("endsAt", "End must follow start.");
});
blockSchema.index({ roomId: 1, active: 1, startsAt: 1, endsAt: 1 });
export const RoomBlock = mongoose.model("RoomBlock", blockSchema);
