import mongoose, { Schema } from "mongoose";

const termSchema = new Schema(
  {
    name: { type: String, required: true },
    academicYear: { type: String, required: true },
    season: { type: String, enum: ["winter", "spring", "summer"], required: true },
    timezone: { type: String, enum: ["Africa/Cairo"], default: "Africa/Cairo" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    teachingStartsAt: { type: Date, required: true },
    teachingEndsAt: { type: Date, required: true },
    advisingDeadline: { type: Date, required: true },
    swapDeadline: { type: Date, required: true },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
termSchema.index({ academicYear: 1, season: 1 }, { unique: true });
export const AcademicTerm = mongoose.model("AcademicTerm", termSchema);
