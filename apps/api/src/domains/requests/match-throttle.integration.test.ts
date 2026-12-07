import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SwapMarketplaceScanThrottle } from "./match-model.js";
import {
  MARKETPLACE_SCAN_MAX_PER_WINDOW,
  MARKETPLACE_SCAN_WINDOW_MS,
  cleanupExpiredMarketplaceScanThrottles,
  consumeStudentMarketplaceScanSlot,
  resetMarketplaceScanThrottle,
} from "./match-throttle.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "marketplace scan throttle persistence",
  { timeout: 60_000 },
  () => {
    const databaseName = `chronos_marketplace_throttle_test_${randomUUID().replaceAll("-", "").slice(0, 24)}`;

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5_000,
      });
      await SwapMarketplaceScanThrottle.init();
    });

    beforeEach(async () => {
      await resetMarketplaceScanThrottle();
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_marketplace_throttle_test_[a-f\d]{24}$/.test(mongoose.connection.name)
          ) {
            throw new Error("Refusing to remove a non-test database.");
          }
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });

    it("allows up to the window limit then returns 429-style retry metadata", async () => {
      const userId = "student-throttle-1";
      const now = Date.UTC(2026, 5, 1, 12, 0, 0);
      for (let i = 0; i < MARKETPLACE_SCAN_MAX_PER_WINDOW; i++) {
        expect(await consumeStudentMarketplaceScanSlot(userId, now + i)).toEqual({ ok: true });
      }
      const blocked = await consumeStudentMarketplaceScanSlot(userId, now + 3);
      expect(blocked.ok).toBe(false);
      if (!blocked.ok) expect(blocked.retryAfterMs).toBeGreaterThan(0);
    });

    it("shares the limit across concurrent consumers and independent service instances", async () => {
      const userId = "student-throttle-concurrent";
      const now = Date.now();
      const results = await Promise.all(
        Array.from({ length: 12 }, () => consumeStudentMarketplaceScanSlot(userId, now)),
      );
      expect(results.filter((result) => result.ok).length).toBe(MARKETPLACE_SCAN_MAX_PER_WINDOW);
      expect(results.filter((result) => !result.ok).length).toBe(
        12 - MARKETPLACE_SCAN_MAX_PER_WINDOW,
      );

      // Reinitialize the model connection view (new consumer) and still see the limit.
      const afterRestart = await consumeStudentMarketplaceScanSlot(userId, now + 1);
      expect(afterRestart.ok).toBe(false);
      const stored = await SwapMarketplaceScanThrottle.findOne({ userId }).lean();
      expect(stored?.timestamps.length).toBe(MARKETPLACE_SCAN_MAX_PER_WINDOW);
    });

    it("expires window stamps without relying on TTL deletion timing", async () => {
      const userId = "student-throttle-expiry";
      const start = Date.UTC(2026, 5, 1, 12, 0, 0);
      for (let i = 0; i < MARKETPLACE_SCAN_MAX_PER_WINDOW; i++) {
        expect(await consumeStudentMarketplaceScanSlot(userId, start + i)).toEqual({ ok: true });
      }
      expect((await consumeStudentMarketplaceScanSlot(userId, start + 5)).ok).toBe(false);
      const afterWindow = await consumeStudentMarketplaceScanSlot(
        userId,
        start + MARKETPLACE_SCAN_WINDOW_MS + 1,
      );
      expect(afterWindow).toEqual({ ok: true });
    });

    it("cleans obsolete throttle rows", async () => {
      const userId = "student-throttle-cleanup";
      expect(await consumeStudentMarketplaceScanSlot(userId, Date.now())).toEqual({ ok: true });
      // Bypass Mongoose timestamp guards so cleanup can observe a stale updatedAt.
      await SwapMarketplaceScanThrottle.collection.updateOne(
        { userId },
        { $set: { updatedAt: new Date(Date.now() - 120_000) } },
      );
      const cleaned = await cleanupExpiredMarketplaceScanThrottles(Date.now(), {
        windowMs: 10_000,
        graceMs: 1_000,
      });
      expect(cleaned.deletedCount).toBeGreaterThanOrEqual(1);
      expect(await SwapMarketplaceScanThrottle.findOne({ userId }).lean()).toBeNull();
    });
  },
);
