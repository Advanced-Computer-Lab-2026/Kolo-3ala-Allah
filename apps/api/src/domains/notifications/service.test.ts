import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientSession } from "mongoose";
import {
  createInAppAdapter,
  createNotificationPublisher,
  createNotificationService,
} from "./service.js";
import type { NotificationRepository } from "./repository.js";
import {
  notificationEventSchema,
  notificationQuerySchema,
  type NotificationView,
} from "./contract.js";
import { decodeCursor, encodeCursor } from "./cursor.js";

const event = {
  eventId: "schedule-1-reviewed-v2",
  recipientUserId: "student-1",
  type: "schedule.ready-for-review",
  title: "Your schedule is ready",
  body: "Review your updated schedule.",
  occurredAt: "2026-09-30T09:00:00Z",
  actionUrl: "/profile",
  source: { area: "schedules", entityId: "schedule-1" },
};
let repository: NotificationRepository;
beforeEach(() => {
  repository = {
    enqueue: vi.fn(async () => {}),
    list: vi.fn(async () => []),
    countUnread: vi.fn(async () => 0),
    markRead: vi.fn(async () => null),
  };
});

describe("notification publisher adapters", () => {
  it("validates events and passes the transaction session to durable delivery", async () => {
    const session = {} as ClientSession;
    await createNotificationPublisher([createInAppAdapter(repository)]).publish(event, { session });
    expect(repository.enqueue).toHaveBeenCalledWith(event, { session });
  });
  it("supports future channels, de-duplicates channels, and fails before partial delivery for unknown channels", async () => {
    const email = { channel: "email", enqueue: vi.fn(async () => {}) };
    const publisher = createNotificationPublisher([createInAppAdapter(repository), email]);
    await publisher.publish(event, { channels: ["in-app", "email", "email"] });
    expect(email.enqueue).toHaveBeenCalledOnce();
    vi.mocked(repository.enqueue).mockClear();
    await expect(publisher.publish(event, { channels: ["in-app", "sms"] })).rejects.toThrow(
      "not configured",
    );
    expect(repository.enqueue).not.toHaveBeenCalled();
    await expect(publisher.publish(event, { channels: [] })).rejects.toThrow("at least one");
    expect(() => createNotificationPublisher([email, email])).toThrow("unique");
  });
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/path\n",
    "/path\u0000",
    "/path\u007f",
  ])("rejects unsafe action links: %s", async (actionUrl) => {
    await expect(
      createNotificationPublisher([createInAppAdapter(repository)]).publish({
        ...event,
        actionUrl,
      }),
    ).rejects.toThrow();
    expect(repository.enqueue).not.toHaveBeenCalled();
  });
  it("allows extensible domain events but rejects empty content and invalid UTC instants", () => {
    expect(
      notificationEventSchema.safeParse({ ...event, type: "finance.deferred-charge-confirmed" })
        .success,
    ).toBe(true);
    expect(notificationEventSchema.safeParse({ ...event, title: " " }).success).toBe(false);
    expect(notificationEventSchema.safeParse({ ...event, occurredAt: "2026-09-30" }).success).toBe(
      false,
    );
  });
});
describe("recipient-scoped inbox service", () => {
  it("paginates with a stable timestamp and ID cursor and counts only own unread records", async () => {
    const row: NotificationView = {
      id: "507f1f77bcf86cd799439011",
      type: event.type,
      title: event.title,
      body: event.body,
      occurredAt: event.occurredAt,
      createdAt: event.occurredAt,
      readAt: null,
      actionUrl: null,
      source: null,
    };
    vi.mocked(repository.list).mockResolvedValue([row, { ...row, id: "507f1f77bcf86cd799439010" }]);
    vi.mocked(repository.countUnread).mockResolvedValue(3);
    const service = createNotificationService(repository);
    const result = await service.listOwn("self", { filter: "unread", limit: 1 });
    expect(repository.list).toHaveBeenCalledWith("self", {
      unreadOnly: true,
      limit: 2,
      cursor: null,
    });
    expect(repository.countUnread).toHaveBeenCalledWith("self");
    expect(result.items).toEqual([row]);
    expect(result.unreadCount).toBe(3);
    expect(decodeCursor(result.nextCursor!)).toEqual({ id: row.id, createdAt: row.createdAt });
    await service.listOwn("self", { filter: "all", limit: 1, cursor: result.nextCursor! });
    expect(repository.list).toHaveBeenLastCalledWith("self", {
      unreadOnly: false,
      limit: 2,
      cursor: { id: row.id, createdAt: row.createdAt },
    });
    await service.markOwnRead("self", row.id);
    expect(repository.markRead).toHaveBeenCalledWith("self", row.id, expect.any(Date));
  });
  it("rejects bad pagination inputs and round-trips valid cursors", () => {
    for (const query of [
      { limit: 51 },
      { limit: -1 },
      { limit: "oops" },
      { cursor: "broken" },
      { filter: "other" },
    ])
      expect(notificationQuerySchema.safeParse(query).success).toBe(false);
    const cursor = { id: "507f1f77bcf86cd799439011", createdAt: event.occurredAt };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(decodeCursor(encodeCursor({ ...cursor, id: "invalid" }))).toBeNull();
  });
});
