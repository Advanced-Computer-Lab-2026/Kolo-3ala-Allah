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
