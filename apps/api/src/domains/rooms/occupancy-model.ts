import mongoose, { Schema } from "mongoose";

// Occupancy storage for read-side availability. Booking/block mutations follow in Steps 4–5.
const reservationSchema = new Schema(
  {
    roomId: { type: String, required: true },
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
