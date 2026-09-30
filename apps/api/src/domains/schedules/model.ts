import mongoose, { Schema } from "mongoose";
import { normalScheduleActions, advisingScheduleActions } from "./workflow.js";

// A term-scoped workflow history, separate from timetable/course assignments.
// Scheduling operations must append actions in the same transaction as their domain changes.
const workflowSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    actions: {
      type: [
        new Schema(
          {
            action: {
              type: String,
              required: true,
              enum: [...normalScheduleActions, ...advisingScheduleActions],
            },
            occurredAt: { type: Date, required: true },
            actorUserId: { type: String, required: true },
            sourceId: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);
workflowSchema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });
export const ScheduleWorkflow = mongoose.model("ScheduleWorkflow", workflowSchema);
