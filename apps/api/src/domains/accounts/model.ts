import mongoose, { Schema } from "mongoose";
import { roles } from "./policy.js";

// A read-only view of Better Auth's user collection. Authentication owns writes.
const identitySchema = new Schema(
  { name: String, email: String, role: { type: String, enum: roles }, active: Boolean },
  { collection: "user" },
);
export const AccountIdentity = mongoose.model("AccountIdentity", identitySchema);

const studentProfileSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, immutable: true },
    seedTag: { type: String, default: null },
    studentId: { type: String, required: true, unique: true, match: /^\d{2}-\d{4,5}$/ },
    faculty: { type: String, required: true, trim: true },
    major: { type: String, default: null, trim: true },
    currentSemester: { type: Number, required: true, min: 1, validate: Number.isInteger },
    academicStanding: {
      type: String,
      required: true,
      enum: ["good-academic-standing", "probation"],
    },
    gpa: { type: Number, min: 0, max: 5, default: null },
    studyGroup: { type: String, default: null },
    enrollmentStatus: { type: String, enum: ["active", "inactive"], default: "active" },
    assignedAdvisorId: { type: String, ref: "AccountIdentity", default: null },
    advisorHistory: {
      type: [
        new Schema(
          {
            advisorId: { type: String, required: true },
            changedAt: { type: Date, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    currentAcademicTermId: { type: String, default: null },
    advisingReasons: {
      type: [String],
      enum: ["probation", "failed-courses", "unattended-courses", "undeclared-major", "transfer"],
      default: [],
    },
    completedCourses: {
      type: [
        new Schema(
          {
            courseCode: { type: String, required: true, trim: true },
            grade: { type: String, required: true, trim: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);
studentProfileSchema.index({ assignedAdvisorId: 1, major: 1, currentSemester: 1 });
export const StudentProfile = mongoose.model("StudentProfile", studentProfileSchema);
