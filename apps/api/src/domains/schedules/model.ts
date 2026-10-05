import mongoose, { Schema } from "mongoose";
import { normalScheduleActions, advisingScheduleActions } from "./contract.js";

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

const slotSchema = new Schema(
  {
    type: { type: String, required: true, enum: ["lecture", "tutorial", "lab"] },
    groupNumber: { type: String, required: true },
    day: {
      type: String,
      required: true,
      enum: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
    },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, required: true },
    instructor: { type: String, default: null },
  },
  { _id: false },
);

const registeredCourseSchema = new Schema(
  {
    courseCode: { type: String, required: true },
    courseTitle: { type: String, required: true },
    creditHours: { type: Number, required: true, min: 1 },
    courseType: { type: String, enum: ["core", "elective", "huma"], default: "core" },
    lecture: { type: slotSchema, default: null },
    tutorial: { type: slotSchema, default: null },
    lab: { type: slotSchema, default: null },
    slots: { type: [slotSchema], default: [] },
  },
  { _id: false },
);

const studentScheduleSchema = new Schema(
  {
    studentUserId: { type: String, required: true, index: true },
    academicTermId: { type: String, required: true },
    scheduleGroupId: { type: String, default: null },
    courses: { type: [registeredCourseSchema], default: [] },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
studentScheduleSchema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });

export const StudentSchedule = mongoose.model("StudentSchedule", studentScheduleSchema);
