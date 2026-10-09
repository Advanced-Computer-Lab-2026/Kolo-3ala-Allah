import mongoose, { Schema } from "mongoose";

// Attendance is recorded independently of scheduling and examination results.
const attendanceSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
attendanceSchema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });
export const StudentTermAttendance = mongoose.model("StudentTermAttendance", attendanceSchema);

const makeupSchema = new Schema(
  {
    attempt: { type: String, enum: ["first", "second"], required: true },
    examinationDate: { type: Date, required: true },
    result: { type: String, required: true },
  },
  { _id: false },
);

const courseAttemptSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    courseCode: { type: String, required: true, immutable: true },
    result: { type: String, default: null },
    makeups: { type: [makeupSchema], default: [] },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
courseAttemptSchema
  .path("makeups")
  .validate(
    (makeups: { attempt: string }[]) =>
      new Set(makeups.map((makeup) => makeup.attempt)).size === makeups.length,
  );
courseAttemptSchema.index({ studentUserId: 1, academicTermId: 1, courseCode: 1 }, { unique: true });
export const CourseAttemptResult = mongoose.model("CourseAttemptResult", courseAttemptSchema);
