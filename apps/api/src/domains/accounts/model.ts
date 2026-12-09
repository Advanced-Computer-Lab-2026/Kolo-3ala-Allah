import mongoose, { Schema } from "mongoose";
import { roles } from "./policy.js";
import { advisingReasons } from "./contract.js";

// Restricted view of Better Auth's users. Account services coordinate role/activity writes;
// authentication owns credentials and sessions.
const identitySchema = new Schema(
  {
    name: String,
    email: String,
    role: { type: String, enum: roles },
    active: Boolean,
    advisorMembershipActive: Boolean,
    roleBeforeAdvisor: { type: String, enum: roles },
    advisorEligibilityVersion: Number,
    clubHeadEligibilityVersion: Number,
    clubHeadClubId: String,
    clubHeadClubName: String,
  },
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
      enum: advisingReasons,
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

const advisorNotificationOutboxSchema = new Schema(
  {
    recipientEmail: { type: String, required: true },
    fullName: { type: String, required: true },
    change: { type: String, enum: ["added", "removed"], required: true },
    status: { type: String, enum: ["pending", "sent"], default: "pending" },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lastError: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true },
);
advisorNotificationOutboxSchema.index({ status: 1, nextAttemptAt: 1 });
export const AdvisorNotificationOutbox = mongoose.model(
  "AdvisorNotificationOutbox",
  advisorNotificationOutboxSchema,
);
