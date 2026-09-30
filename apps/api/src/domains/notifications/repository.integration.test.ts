import { randomUUID } from "node:crypto";
import mongoose, { type Connection } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Notification } from "./model.js";
import { createNotificationRepository, type NotificationRepository } from "./repository.js";
import {
  createInAppAdapter,
  createNotificationPublisher,
  createNotificationService,
} from "./service.js";

// Opt-in real MongoDB checks. Each run creates and removes its own isolated DB.
describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "MongoDB notification persistence and transactions",
  () => {
    const databaseName = `chronos_notification_test_${randomUUID().replaceAll("-", "")}`;
    let connection: Connection;
    let model: typeof Notification;
    let repository: NotificationRepository;
    const event = {
      eventId: "event-1",
      recipientUserId: "alice",
      type: "schedule.processed",
      title: "Schedule processed",
      body: "Your schedule is available.",
      occurredAt: "2026-09-30T09:00:00Z",
    };
    beforeAll(async () => {
      connection = await mongoose
        .createConnection(process.env.MONGODB_TEST_URI!, {
          dbName: databaseName,
          serverSelectionTimeoutMS: 5000,
        })
        .asPromise();
      model = connection.model("Notification", Notification.schema);
      await model.init();
      repository = createNotificationRepository(model);
    });
    beforeEach(async () => {
      await model.deleteMany({});
    });
    afterAll(async () => {
      if (!connection) return;
      try {
        if (
          connection.name !== databaseName ||
          !/^chronos_notification_test_[a-f\d]{32}$/.test(connection.name)
        )
          throw new Error("Refusing to remove a non-test database.");
        await connection.dropDatabase();
      } finally {
        await connection.close();
      }
    });
    it("deduplicates concurrent publishing and preserves content/readAt when retried", async () => {
      const publisher = createNotificationPublisher([createInAppAdapter(repository)]);
      await Promise.all(Array.from({ length: 8 }, () => publisher.publish(event)));
      expect(await model.countDocuments()).toBe(1);
      const record = (
        await repository.list("alice", { unreadOnly: false, limit: 10, cursor: null })
      )[0]!;
      const firstRead = new Date("2026-09-30T10:00:00Z");
      const reads = await Promise.all(
        Array.from({ length: 5 }, () => repository.markRead("alice", record.id, firstRead)),
      );
      expect(reads.every((item) => item?.readAt === firstRead.toISOString())).toBe(true);
      await publisher.publish({ ...event, title: "Retry must not overwrite" });
      const retried = await repository.markRead(
        "alice",
        record.id,
        new Date("2026-09-30T11:00:00Z"),
      );
      expect(retried?.title).toBe(event.title);
      expect(retried?.readAt).toBe(firstRead.toISOString());
      expect(await repository.countUnread("alice")).toBe(0);
    });
    it("isolates recipients and treats a foreign ID as missing", async () => {
      const publisher = createNotificationPublisher([createInAppAdapter(repository)]);
      await publisher.publish(event);
      await publisher.publish({ ...event, recipientUserId: "bob" });
      expect(await model.countDocuments()).toBe(2);
      const alice = (
        await repository.list("alice", { unreadOnly: true, limit: 20, cursor: null })
      )[0]!;
      expect(await repository.markRead("bob", alice.id, new Date())).toBeNull();
      expect(await repository.countUnread("alice")).toBe(1);
      expect(await repository.countUnread("bob")).toBe(1);
    });
    it("does not expose a notification from a rolled-back workflow transaction", async () => {
      const publisher = createNotificationPublisher([createInAppAdapter(repository)]);
      await expect(
        connection.transaction(async (session) => {
          await publisher.publish(event, { session });
          throw new Error("Workflow failed");
        }),
      ).rejects.toThrow("Workflow failed");
      expect(await repository.countUnread("alice")).toBe(0);
      await connection.transaction(async (session) => {
        await publisher.publish(event, { session });
      });
      expect(await repository.countUnread("alice")).toBe(1);
    });
    it("paginates tied timestamps without duplicates or omissions", async () => {
      const publisher = createNotificationPublisher([createInAppAdapter(repository)]);
      for (let index = 0; index < 5; index++)
        await publisher.publish({ ...event, eventId: `event-${index}` });
      await model.updateMany(
        {},
        { $set: { createdAt: new Date(event.occurredAt) } },
        { timestamps: false },
      );
      const service = createNotificationService(repository);
      const first = await service.listOwn("alice", { filter: "all", limit: 2 });
      const second = await service.listOwn("alice", {
        filter: "all",
        limit: 2,
        cursor: first.nextCursor!,
      });
      const third = await service.listOwn("alice", {
        filter: "all",
        limit: 2,
        cursor: second.nextCursor!,
      });
      expect(
        new Set([...first.items, ...second.items, ...third.items].map((row) => row.id)).size,
      ).toBe(5);
      expect(third.nextCursor).toBeNull();
      expect(first.unreadCount).toBe(5);
    });
  },
);
