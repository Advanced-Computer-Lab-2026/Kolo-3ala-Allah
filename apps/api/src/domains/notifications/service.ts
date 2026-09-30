import type { z } from "zod";
import {
  notificationEventSchema,
  notificationQuerySchema,
  type NotificationEvent,
  type NotificationPage,
} from "./contract.js";
import {
  notificationRepository,
  type EnqueueOptions,
  type NotificationRepository,
} from "./repository.js";
import { decodeCursor, encodeCursor } from "./cursor.js";

export interface NotificationAdapter {
  readonly channel: string;
  // Adapters enqueue durable delivery; external side effects run after commit.
  enqueue(event: NotificationEvent, options: EnqueueOptions): Promise<void>;
}
export function createInAppAdapter(
  repository: NotificationRepository = notificationRepository,
): NotificationAdapter {
  return { channel: "in-app", enqueue: (event, options) => repository.enqueue(event, options) };
}
export function createNotificationPublisher(
  adapters: readonly NotificationAdapter[] = [createInAppAdapter()],
) {
  const channels = new Map(adapters.map((adapter) => [adapter.channel, adapter]));
  if (channels.size !== adapters.length) throw new Error("Notification channels must be unique.");
  return {
    async publish(
      input: z.input<typeof notificationEventSchema>,
      options: EnqueueOptions & { channels?: readonly string[] } = {},
    ) {
      const event = notificationEventSchema.parse(input);
      const requested = [...new Set(options.channels ?? ["in-app"])];
      if (requested.length === 0) throw new Error("Select at least one notification channel.");
      const selected = requested.map((channel) => {
        const adapter = channels.get(channel);
        if (!adapter) throw new Error(`Notification channel is not configured: ${channel}`);
        return adapter;
      });
      // MongoDB sessions cannot run concurrent operations. The producer owns
      // the transaction when publishing across records or channels.
      for (const adapter of selected)
        await adapter.enqueue(event, options.session ? { session: options.session } : {});
    },
  };
}
export const notifications = createNotificationPublisher();

export function createNotificationService(
  repository: NotificationRepository = notificationRepository,
) {
  return {
    async listOwn(
      userId: string,
      query: z.infer<typeof notificationQuerySchema>,
    ): Promise<NotificationPage> {
      const [records, unreadCount] = await Promise.all([
        repository.list(userId, {
          unreadOnly: query.filter === "unread",
          limit: query.limit + 1,
          cursor: query.cursor ? decodeCursor(query.cursor) : null,
        }),
        repository.countUnread(userId),
      ]);
      const items = records.slice(0, query.limit);
      const last = items.at(-1);
      return {
        items,
        unreadCount,
        nextCursor:
          records.length > query.limit && last
            ? encodeCursor({ createdAt: last.createdAt, id: last.id })
            : null,
      };
    },
    countOwnUnread: (userId: string) => repository.countUnread(userId),
    markOwnRead: (userId: string, id: string) => repository.markRead(userId, id, new Date()),
  };
}
