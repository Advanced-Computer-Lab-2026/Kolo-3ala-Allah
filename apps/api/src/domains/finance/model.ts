import mongoose, { Schema } from "mongoose";

const relatedSchema = new Schema(
  {
    type: { type: String, required: true, enum: ["request", "payment"] },
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const walletTransactionSchema = new Schema(
  {
    userId: { type: String, required: true, immutable: true },
    seedTag: { type: String, default: null },
    type: { type: String, required: true, enum: ["refund-credit", "payment-debit"] },
    amount: { type: Number, required: true, min: 0 },
    occurredAt: { type: Date, required: true },
    related: { type: relatedSchema, required: true },
    resultingBalance: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

walletTransactionSchema.index({ userId: 1, occurredAt: -1, _id: -1 });
walletTransactionSchema.index({ userId: 1, seedTag: 1 });

export const WalletTransaction = mongoose.model("WalletTransaction", walletTransactionSchema);

const courseItemSchema = new Schema(
  {
    courseCode: { type: String, required: true, trim: true },
    courseName: { type: String, trim: true, default: "" },
    creditHours: { type: Number, required: true, min: 1 },
    courseType: { type: String, required: true, enum: ["repeated", "new"] },
    pricePerHour: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const extraHoursRequestSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    studentId: { type: String, required: true, trim: true },
    academicTermId: { type: String, required: true, trim: true },
    requestingAdvisorId: { type: String, default: null },
    requestedHours: { type: Number, required: true, min: 1 },
    courses: { type: [courseItemSchema], required: true },
    totalCost: { type: Number, required: true, min: 0 },
    coordinatorDecision: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
    },
    coordinatorNote: { type: String, default: "" },
    status: {
      type: String,
      enum: [
        "Pending Approval",
        "Awaiting Payment Choice",
        "Deferred to Next Installment",
        "Paid",
        "Failed",
        "Cancelled",
        "Refunded",
      ],
      default: "Awaiting Payment Choice",
    },
    settlementOption: {
      type: String,
      enum: ["none", "deferred-installment", "wallet", "gateway"],
      default: "none",
    },
    settlementStatus: {
      type: String,
      enum: ["unsettled", "deferred", "paid", "cancelled", "refunded"],
      default: "unsettled",
    },
    deferredChargeId: { type: Schema.Types.ObjectId, ref: "DeferredCharge", default: null },
    activatedAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

extraHoursRequestSchema.index({ studentUserId: 1, academicTermId: 1 });
extraHoursRequestSchema.index({ studentUserId: 1, status: 1 });

export const ExtraHoursRequest = mongoose.model("ExtraHoursRequest", extraHoursRequestSchema);

const deferredChargeSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    studentId: { type: String, required: true, trim: true },
    extraHoursRequestId: {
      type: Schema.Types.ObjectId,
      ref: "ExtraHoursRequest",
      required: true,
      immutable: true,
    },
    reference: { type: String, required: true, unique: true },
    academicTermId: { type: String, required: true, trim: true },
    installmentName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "EGP" },
    status: {
      type: String,
      enum: ["outstanding", "paid", "cancelled"],
      default: "outstanding",
    },
    confirmedAt: { type: Date, required: true },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

deferredChargeSchema.index({ studentUserId: 1, confirmedAt: -1 });
deferredChargeSchema.index({ reference: 1 }, { unique: true });

export const DeferredCharge = mongoose.model("DeferredCharge", deferredChargeSchema);
