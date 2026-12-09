import mongoose, { Schema } from "mongoose";

const hoursSchema = new Schema(
  {
    day: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
  },
  { _id: false },
);
const roomSchema = new Schema(
  {
    code: { type: String, required: true },
    locationType: { type: String, enum: ["room", "lecture-hall"], default: "room" },
    seedTag: { type: String, default: null },
    building: { type: String, required: true },
    capacity: { type: Number, required: true, min: 1 },
    facilities: { type: [String], default: [] },
    aliases: { type: [String], required: true },
    aliasKeys: { type: [String], required: true },
    openingHours: { type: [hoursSchema], default: [] },
    reservationMode: {
      type: String,
      enum: ["closed", "all-free", "selected-weekly"],
      default: null,
    },
    reservationHours: { type: [hoursSchema], default: [] },
    active: { type: Boolean, default: true },
    bookable: { type: Boolean, default: false },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: null },
    revision: { type: Number, default: 1 },
  },
  { timestamps: true },
);
// Unique multikey index also prevents a room code from being another room's alias.
roomSchema.index({ aliasKeys: 1 }, { unique: true });
roomSchema.index({ active: 1, code: 1, _id: 1 });
export const Room = mongoose.model("Room", roomSchema);

const policySchema = new Schema({
  _id: { type: String, required: true },
  incrementMinutes: { type: Number, required: true },
  maxDurationMinutes: { type: Number, required: true },
  advanceDays: { type: Number, required: true },
  maxUpcomingBookings: { type: Number, required: true },
  revision: { type: Number, required: true },
  updatedAt: { type: Date, required: true },
  updatedBy: { type: String, required: true },
});
export const RoomBookingPolicy = mongoose.model("RoomBookingPolicy", policySchema);
