import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    eventId: { type: String, required: true, immutable: true },
    recipientUserId: { type: String, required: true, immutable: true },
    type: { type: String, required: true },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 2000 },
    occurredAt: { type: Date, required: true },
    actionUrl: { type: String, default: null },
    source: { type: new Schema({ area: String, entityId: String }, { _id: false }), default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);
notificationSchema.index({ recipientUserId: 1, eventId: 1 }, { unique: true });
notificationSchema.index({ recipientUserId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ recipientUserId: 1, readAt: 1, createdAt: -1, _id: -1 });
export const Notification = mongoose.model("Notification", notificationSchema);
