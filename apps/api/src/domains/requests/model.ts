import mongoose, { Schema } from "mongoose";

const scheduleSessionSnapshotSchema = new Schema(
  {
    id: { type: String, required: true },
    courseCode: { type: String, required: true },
    courseName: { type: String, required: true },
    component: { type: String, enum: ["lecture", "tutorial", "lab"], required: true },
    groupNumber: { type: String, required: true },
    sessionNumber: { type: Number, required: true, min: 1, validate: Number.isInteger },
    day: { type: Number, required: true, min: 0, max: 6, validate: Number.isInteger },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, required: true },
    instructor: { type: String, default: null },
  },
  { _id: false },
);

const currentScheduleSnapshotSchema = new Schema(
  {
    scheduleId: { type: String, required: true },
    revision: { type: Number, required: true, min: 1, validate: Number.isInteger },
    sessions: { type: [scheduleSessionSnapshotSchema], required: true },
    daysOff: { type: [Number], required: true },
  },
  { _id: false },
);

const swapRequestSchema = new Schema(
  {
    requester: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
      immutable: true,
    },
    academicTermId: { type: String, required: true, immutable: true },
    currentGroup: { type: String, required: true, immutable: true },
    currentGroupTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "StandardScheduleTemplate",
      default: null,
      immutable: true,
    },
    currentSchedule: { type: currentScheduleSnapshotSchema, required: true, immutable: true },
    desiredGroups: {
      type: [String],
      required: true,
      validate: (groups: string[]) => groups.length > 0,
    },
    desiredGroupTemplateIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "StandardScheduleTemplate" }],
      default: [],
      immutable: true,
    },
    status: {
      type: String,
      enum: ["Open", "Completed", "Withdrawn", "Expired"],
      default: "Open",
    },
    /** Set when the request is completed; null for open/withdrawn/expired rows. */
    completionSource: {
      type: String,
      enum: ["manual", "marketplace"],
      default: null,
    },
    marketplaceMatchId: {
      type: Schema.Types.ObjectId,
      ref: "SwapMarketplaceMatch",
      default: null,
    },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);
swapRequestSchema.index({ academicTermId: 1, status: 1, currentGroup: 1 });
swapRequestSchema.index({ academicTermId: 1, status: 1, desiredGroups: 1 });
swapRequestSchema.index({ status: 1, academicTermId: 1, createdAt: 1, _id: 1 });

swapRequestSchema.index(
  { requester: 1 },
  { unique: true, partialFilterExpression: { status: "Open" } },
);

export const SwapRequest = mongoose.model("SwapRequest", swapRequestSchema);

const currentSlotSnapshotSchema = new Schema(
  {
    id: { type: String, required: true },
    courseCode: { type: String, required: true },
    courseName: { type: String, required: true },
    component: { type: String, enum: ["lecture", "tutorial", "lab"], required: true },
    groupNumber: { type: String, required: true },
    sessionNumber: { type: Number, required: true, min: 1, validate: Number.isInteger },
    day: { type: Number, required: true, min: 0, max: 6, validate: Number.isInteger },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, required: true },
    instructor: { type: String, default: null },
  },
  { _id: false },
);

const slotChangeRequestSchema = new Schema(
  {
    requester: {
      type: Schema.Types.ObjectId,
      ref: "StudentProfile",
      required: true,
      immutable: true,
    },
    academicTermId: { type: String, required: true, immutable: true },
    scheduleId: { type: String, required: true, immutable: true },
    scheduleRevision: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
      immutable: true,
    },
    courseCode: { type: String, required: true, trim: true, immutable: true },
    componentType: {
      type: String,
      enum: ["lecture", "tutorial", "lab"],
      required: true,
      immutable: true,
    },
    currentSlot: { type: currentSlotSnapshotSchema, required: true, immutable: true },
    replacementSlot: {
      type: currentSlotSnapshotSchema,
      default: null,
      required: function (this: { status?: string }) {
        return this.status === "Approved";
      },
    },
    preferenceNote: { type: String, trim: true, maxlength: 500, default: "" },
    responseNote: { type: String, trim: true, maxlength: 500, default: null },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: null },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "Withdrawn"],
      default: "Pending",
    },
  },
  { timestamps: true },
);
slotChangeRequestSchema.index({ requester: 1, academicTermId: 1, createdAt: -1 });
slotChangeRequestSchema.virtual("course", {
  ref: "Course",
  localField: "courseCode",
  foreignField: "code",
  justOne: true,
});

export const SlotChangeRequest = mongoose.model("SlotChangeRequest", slotChangeRequestSchema);
