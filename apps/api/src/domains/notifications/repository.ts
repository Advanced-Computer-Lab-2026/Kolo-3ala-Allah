import { Types, type ClientSession } from "mongoose";
import { Notification } from "./model.js";
import type { NotificationEvent, NotificationView } from "./contract.js";
import type { NotificationCursor } from "./cursor.js";

export type EnqueueOptions = { session?: ClientSession };
export interface NotificationRepository {
  enqueue(event: NotificationEvent, options: EnqueueOptions): Promise<void>;
  list(
    userId: string,
    query: { unreadOnly: boolean; limit: number; cursor: NotificationCursor | null },
  ): Promise<NotificationView[]>;
  countUnread(userId: string): Promise<number>;
  markRead(userId: string, id: string, readAt: Date): Promise<NotificationView | null>;
}

type StoredNotification = {
  _id: Types.ObjectId;
  type: string;
  title: string;
  body: string;
  occurredAt: Date;
  createdAt: Date;
  readAt?: Date | null;
  actionUrl?: string | null;
  source?: { area?: string | null; entityId?: string | null } | null;
};
function toView(record: StoredNotification): NotificationView {
  return {
    id: record._id.toString(),
    type: record.type,
    title: record.title,
    body: record.body,
    occurredAt: record.occurredAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
    readAt: record.readAt?.toISOString() ?? null,
    actionUrl: record.actionUrl ?? null,
    source:
      record.source?.area && record.source.entityId
        ? { area: record.source.area, entityId: record.source.entityId }
        : null,
  };
}

export function createNotificationRepository(model = Notification): NotificationRepository {
  return {
    async enqueue(event, options) {
      // Wait for the unique delivery index before accepting the first event.
      // Mongoose caches this initialization promise for subsequent publishes.
      await model.init();
      try {
        await model.updateOne(
          { recipientUserId: event.recipientUserId, eventId: event.eventId },
          {
            $setOnInsert: {
              ...event,
              occurredAt: new Date(event.occurredAt),
              createdAt: new Date(),
              updatedAt: new Date(),
              readAt: null,
            },
          },
          { upsert: true, runValidators: true, timestamps: false, ...options },
        );
      } catch (error) {
        // A concurrent upsert may win. A transaction's duplicate-key error must
        // propagate to its owner because MongoDB has already aborted the transaction.
        if (
          options.session ||
          !(error instanceof Error) ||
          !("code" in error) ||
          error.code !== 11000
        )
          throw error;
        const exists = await model.exists({
          recipientUserId: event.recipientUserId,
          eventId: event.eventId,
        });
        if (!exists) throw error;
      }
    },
    async list(userId, { unreadOnly, limit, cursor }) {
      const records = await model
        .find({
          recipientUserId: userId,
          ...(unreadOnly ? { readAt: null } : {}),
          ...(cursor
            ? {
                $or: [
                  { createdAt: { $lt: new Date(cursor.createdAt) } },
                  {
                    createdAt: new Date(cursor.createdAt),
                    _id: { $lt: new Types.ObjectId(cursor.id) },
                  },
                ],
              }
            : {}),
        })
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .lean();
      return records.map(toView);
    },
    async countUnread(userId) {
      return model.countDocuments({ recipientUserId: userId, readAt: null });
    },
    async markRead(userId, id, readAt) {
      const updated = await model
        .findOneAndUpdate(
          { _id: id, recipientUserId: userId, readAt: null },
          { $set: { readAt } },
          { returnDocument: "after" },
        )
        .lean();
      // Repeated/concurrent reads keep the original read timestamp. Both queries
      // include ownership, so a foreign ID is indistinguishable from a missing ID.
      const record = updated ?? (await model.findOne({ _id: id, recipientUserId: userId }).lean());
      return record ? toView(record) : null;
    },
  };
}
export const notificationRepository = createNotificationRepository();
