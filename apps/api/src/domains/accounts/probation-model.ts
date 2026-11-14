
import mongoose, { Schema } from "mongoose";

const academicStandingHistorySchema = new Schema(
  {
    studentUserId: {
      type: String,
      required: true,
      immutable: true,
    },
    academicTermId: {
      type: String,
      required: true,
      immutable: true,
    },
    academicStanding: {
      type: String,
      enum: ["good-academic-standing", "probation"],
      required: true,
    },
  },
  { timestamps: true },
);

academicStandingHistorySchema.index(
  { studentUserId: 1, academicTermId: 1 },
  { unique: true },
);

export const AcademicStandingHistory = mongoose.model(
  "AcademicStandingHistory",
  academicStandingHistorySchema,
);
