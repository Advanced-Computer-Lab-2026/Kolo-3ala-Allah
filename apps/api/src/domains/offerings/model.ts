import mongoose, { Schema } from "mongoose";
import { components } from "./contract.js";

const timeField = { type: String, required: true, match: /^(?:[01]\d|2[0-3]):[0-5]\d$/ };
const slotSchema = new Schema(
  {
    id: { type: String, required: true },
    component: { type: String, enum: components, required: true },
    groupNumber: { type: String, required: true },
    sessionNumber: { type: Number, required: true, min: 1, validate: Number.isInteger },
    day: { type: Number, required: true, min: 0, max: 6, validate: Number.isInteger },
    startTime: timeField,
    endTime: timeField,
    room: { type: String, required: true, trim: true },
    instructor: { type: String, default: null },
    maximumCapacity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    assignedStudentCount: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  },
  { _id: false },
);
slotSchema.pre("validate", function () {
  if (this.endTime <= this.startTime)
    this.invalidate("endTime", "End time must follow start time.");
  if (this.assignedStudentCount > this.maximumCapacity)
    this.invalidate("assignedStudentCount", "Assigned students exceed capacity.");
});
const offeringSchema = new Schema(
  {
    academicTermId: { type: String, required: true },
    courseCode: { type: String, required: true },
    revision: { type: Number, default: 1, min: 1, validate: Number.isInteger },
    published: { type: Boolean, default: false },
    instructors: { type: [String], default: [] },
    eligibleGroups: { type: [{ major: String, semester: Number }], default: [] },
    slots: { type: [slotSchema], default: [] },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
offeringSchema.index({ academicTermId: 1, courseCode: 1 }, { unique: true });
export const CourseOffering = mongoose.model("CourseOffering", offeringSchema);
