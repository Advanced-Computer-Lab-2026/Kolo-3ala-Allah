import mongoose, { Schema } from "mongoose";

const academicCourseRecordSchema = new Schema(
  {
    studentUserId: { type: String, required: true, index: true },
    courseCode: { type: String, required: true, trim: true, uppercase: true },
    courseName: { type: String, default: null, trim: true },
    status: { type: String, enum: ["passed", "failed", "unattended"], required: true },
    grade: { type: String, default: null, trim: true },
    academicTermLabel: { type: String, default: null, trim: true },
    attemptedAt: { type: Date, default: null },
    seedTag: { type: String, default: null },
    demoRecordKey: { type: String, default: null },
  },
  { timestamps: true },
);

academicCourseRecordSchema.index({ studentUserId: 1, courseCode: 1, status: 1 });

academicCourseRecordSchema.index(
  { seedTag: 1, demoRecordKey: 1 },
  { unique: true, partialFilterExpression: { demoRecordKey: { $type: "string" } } },
);

export const AcademicCourseRecord = mongoose.model(
  "AcademicCourseRecord",
  academicCourseRecordSchema,
);

const mandatoryCourseRemovalRequestSchema = new Schema(
  {
    studentUserId: { type: String, required: true, index: true },
    advisorUserId: { type: String, required: false, default: null, index: true },
    courseCode: { type: String, required: true, trim: true, uppercase: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: true,
      default: "pending",
    },
    reason: { type: String, default: null, trim: true },
    responseNote: { type: String, default: null, trim: true },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: String, default: null },
    seedTag: { type: String, default: null },
    demoRecordKey: { type: String, default: null },
  },
  { timestamps: true },
);

mandatoryCourseRemovalRequestSchema.index({ studentUserId: 1, courseCode: 1, status: 1 });

mandatoryCourseRemovalRequestSchema.index({
  advisorUserId: 1,
  status: 1,
  createdAt: -1,
});

mandatoryCourseRemovalRequestSchema.index(
  { seedTag: 1, demoRecordKey: 1 },
  { unique: true, partialFilterExpression: { demoRecordKey: { $type: "string" } } },
);

export const MandatoryCourseRemovalRequest = mongoose.model(
  "MandatoryCourseRemovalRequest",
  mandatoryCourseRemovalRequestSchema,
);
