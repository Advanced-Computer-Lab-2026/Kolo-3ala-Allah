import mongoose, { Schema } from "mongoose";

const preferenceSchema = new Schema(
  {
    kind: { type: String, required: true, enum: ["day", "time", "group", "day-off"] },
    direction: { type: String, enum: ["preferred", "avoided"] },
    day: { type: Number, min: 0, max: 6, default: null },
    startTime: String,
    endTime: String,
    offeringId: String,
    component: { type: String, enum: ["lecture", "tutorial", "lab"] },
    groupNumber: String,
  },
  { _id: false },
);
const schema = new Schema(
  {
    studentUserId: { type: String, required: true },
    academicTermId: { type: String, required: true },
    revision: { type: Number, required: true, min: 1 },
    preferences: { type: [preferenceSchema], default: [] },
    note: { type: String, default: "", maxlength: 1000 },
  },
  { timestamps: true },
);
schema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });
export const SchedulingPreferences = mongoose.model("SchedulingPreferences", schema);
