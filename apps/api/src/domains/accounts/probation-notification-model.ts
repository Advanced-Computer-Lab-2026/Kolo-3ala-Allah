
import mongoose, { Schema } from "mongoose";

const probationWarningOutboxSchema = new Schema(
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
    recipientEmail: {
      type: String,
      required: true,
    },
    fullName: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "sent"],
      default: "pending",
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    nextAttemptAt: {
      type: Date,
      default: Date.now,
    },
    lastError: {
      type: String,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

probationWarningOutboxSchema.index(
  { studentUserId: 1, academicTermId: 1 },
  { unique: true },
);

export const ProbationWarningOutbox = mongoose.model(
  "ProbationWarningOutbox",
  probationWarningOutboxSchema,
);
