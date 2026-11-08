import mongoose, { Schema } from "mongoose";

const graduationPlanTermSchema = new Schema(
  {
    termId: { type: String, default: null },
    season: { type: String, enum: ["winter", "spring", "summer"], required: true },
    academicYear: { type: String, required: true },
    courseCodes: {
      type: [String],
      required: true,
      default: [],
    },
    totalCreditHours: { type: Number, required: true, min: 0 },
    maxCreditHours: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const graduationPlanSchema = new Schema(
  {
    studentUserId: { type: String, required: true, index: true },
    advisorUserId: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ["draft", "submitted", "accepted", "rejected"],
      default: "draft",
      required: true,
      index: true,
    },
    terms: {
      type: [graduationPlanTermSchema],
      required: true,
      validate: (v: unknown[]) => Array.isArray(v) && v.length > 0,
    },
    totalCreditHours: { type: Number, required: true, min: 0 },
    exitExamCourseCode: { type: String, default: null, trim: true, uppercase: true },
    approvedCreditHourLimit: { type: Number, default: null, min: 0 },
    submittedAt: { type: Date, default: null },
    responseNote: { type: String, default: null, trim: true },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

graduationPlanSchema.index({ studentUserId: 1, status: 1 });
export const GraduationPlan = mongoose.model("GraduationPlan", graduationPlanSchema);

const exitExamRequestSchema = new Schema(
  {
    studentUserId: { type: String, required: true, index: true },
    advisorUserId: { type: String, required: true, index: true },
    courseCode: { type: String, required: true, trim: true, uppercase: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      required: true,
      index: true,
    },
    reason: { type: String, required: true, trim: true },
    responseNote: { type: String, default: null, trim: true },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

exitExamRequestSchema.index({ studentUserId: 1, courseCode: 1, status: 1 });
export const ExitExamRequest = mongoose.model("ExitExamRequest", exitExamRequestSchema);
