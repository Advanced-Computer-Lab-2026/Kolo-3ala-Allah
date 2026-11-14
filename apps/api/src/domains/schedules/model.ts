import mongoose, { Schema } from "mongoose";
import { normalScheduleActions, advisingScheduleActions } from "./contract.js";

// A term-scoped workflow history, separate from timetable/course assignments.
// Scheduling operations must append actions in the same transaction as their domain changes.
const workflowSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    seedTag: { type: String, default: null },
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
            revision: { type: Number, min: 1, default: null },
            reason: { type: String, default: null },
            actorName: { type: String, default: null },
            actorEmail: { type: String, default: null },
            actorRole: {
              type: String,
              enum: ["coordinator", "advisor", "administrator"],
              default: null,
            },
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

const assignmentSchema = new Schema(
  {
    courseCode: { type: String, required: true },
    offeringRevision: { type: Number, required: true, min: 1, validate: Number.isInteger },
    slotIds: { type: [String], default: [] },
  },
  { _id: false },
);

const templateSchema = new Schema(
  {
    academicTermId: { type: String, required: true },
    major: { type: String, required: true },
    semester: { type: Number, required: true, min: 1 },
    groupNumber: { type: String, required: true },
    published: { type: Boolean, default: false },
    assignments: { type: [assignmentSchema], default: [] },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
templateSchema.index(
  { academicTermId: 1, major: 1, semester: 1, groupNumber: 1 },
  { unique: true },
);
export const StandardScheduleTemplate = mongoose.model("StandardScheduleTemplate", templateSchema);

const studentScheduleSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    kind: { type: String, enum: ["standard", "advising"], required: true },
    revision: { type: Number, required: true, min: 1, validate: Number.isInteger },
    standardTemplateId: { type: String, default: null },
    groupNumber: { type: String, default: null },
    requiredCourseCodes: { type: [String], default: [] },
    bachelorProject: {
      selectedTerm: { type: String, enum: ["winter", "spring"], default: null },
      addedBy: { type: String, default: null },
      addedAt: { type: Date, default: null },
    },
    assignments: { type: [assignmentSchema], default: [] },
    // Academic validation evidence belongs to this revision. Structural checks are
    // also recomputed when reading; a status or empty issues array alone cannot release a draft.
    validation: {
      revision: { type: Number, default: null },
      checkedAt: { type: Date, default: null },
      checkedBy: { type: String, default: null },
      blockingIssues: { type: [String], default: [] },
    },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
studentScheduleSchema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });
export const StudentSchedule = mongoose.model("StudentSchedule", studentScheduleSchema);
