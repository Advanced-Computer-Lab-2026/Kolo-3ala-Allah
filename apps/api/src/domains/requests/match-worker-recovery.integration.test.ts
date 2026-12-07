import { randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  SwapMarketplaceMatch,
  SwapMarketplaceRematchJob,
  SwapMatchReservation,
  SwapMatchSuppression,
} from "./match-model.js";
import {
  bindMarketplaceRematchScanner,
  enqueueMarketplaceRematch,
  processMarketplaceRematchJobs,
} from "./match-rematch.js";
import { createMarketplaceMatchService } from "./match-service.js";
import { SwapRequest } from "./model.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "marketplace worker restart and recovery",
  { timeout: 60_000 },
  () => {
    const databaseName = `chronos_marketplace_worker_test_${randomUUID().replaceAll("-", "").slice(0, 24)}`;

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5_000,
      });
      await Promise.all([
        SwapMarketplaceMatch.init(),
        SwapMatchReservation.init(),
        SwapMatchSuppression.init(),
        SwapMarketplaceRematchJob.init(),
        SwapRequest.init(),
      ]);
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_marketplace_worker_test_[a-f\d]{24}$/.test(mongoose.connection.name)
          ) {
            throw new Error("Refusing to remove a non-test database.");
          }
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });

    it("keeps pending rematch jobs across process restarts and retries failures", async () => {
      const termId = new Types.ObjectId().toString();
      await enqueueMarketplaceRematch(termId, new Date("2026-01-01T00:00:00.000Z"));
      const stored = await SwapMarketplaceRematchJob.findOne({ academicTermId: termId }).lean();
      expect(stored?.status).toBe("pending");

      let attempts = 0;
      bindMarketplaceRematchScanner(async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("simulated rematch failure");
        return { createdMatchIds: [] };
      });

      // Intentional failure injection: keep the rematch error path covered without noisy stderr.
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      try {
        await processMarketplaceRematchJobs(5);
        const afterFailure = await SwapMarketplaceRematchJob.findOne({
          academicTermId: termId,
        }).lean();
        expect(afterFailure?.status).toBe("pending");
        expect(afterFailure?.attempts).toBeGreaterThanOrEqual(1);
        expect(afterFailure?.lastError).toMatch(/simulated rematch failure/);
        expect(consoleError).toHaveBeenCalled();
      } finally {
        consoleError.mockRestore();
      }

      await SwapMarketplaceRematchJob.updateOne(
        { academicTermId: termId },
        { $set: { nextAttemptAt: new Date(Date.now() - 1_000) } },
      );
      await processMarketplaceRematchJobs(5);
      expect(attempts).toBe(2);
      const afterSuccess = await SwapMarketplaceRematchJob.findOne({
        academicTermId: termId,
      }).lean();
      expect(afterSuccess?.status).toBe("pending");
      expect(afterSuccess?.lastError).toBeNull();
      expect(afterSuccess?.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 86_400_000);
    });

    it("expires overdue matches idempotently and releases reservations after restart", async () => {
      const now = new Date("2026-06-01T12:00:00.000Z");
      const service = createMarketplaceMatchService({ now: () => now });
      const matchId = new Types.ObjectId();
      const requestId = new Types.ObjectId();
      await SwapMarketplaceMatch.create({
        _id: matchId,
        academicTermId: new Types.ObjectId().toString(),
        matchType: "direct",
        status: "AwaitingConfirmation",
        candidateKey: `${requestId}|other`,
        preferenceFingerprint: "fp",
        participants: [
          {
            requestId,
            studentProfileId: new Types.ObjectId(),
            studentUserId: new Types.ObjectId().toString(),
            anonymousLabel: "Participant A",
            currentGroup: "1",
            destinationGroup: "2",
            currentTemplateId: new Types.ObjectId(),
            destinationTemplateId: new Types.ObjectId(),
            scheduleId: new Types.ObjectId().toString(),
            scheduleRevision: 1,
            confirmationStatus: "Pending",
            confirmedAt: null,
            declinedAt: null,
          },
          {
            requestId: new Types.ObjectId(),
            studentProfileId: new Types.ObjectId(),
            studentUserId: new Types.ObjectId().toString(),
            anonymousLabel: "Participant B",
            currentGroup: "2",
            destinationGroup: "1",
            currentTemplateId: new Types.ObjectId(),
            destinationTemplateId: new Types.ObjectId(),
            scheduleId: new Types.ObjectId().toString(),
            scheduleRevision: 1,
            confirmationStatus: "Pending",
            confirmedAt: null,
            declinedAt: null,
          },
        ],
        proposedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000),
        expiresAt: new Date(now.getTime() - 60_000),
      });
      await SwapMatchReservation.create({
        requestId,
        matchId,
        studentUserId: "u1",
      });

      await service.expireDueMatches();
      await service.expireDueMatches();
      const match = await SwapMarketplaceMatch.findById(matchId).lean();
      expect(match?.status).toBe("Expired");
      expect(await SwapMatchReservation.countDocuments({ matchId })).toBe(0);
    });

    it("recovers a fully confirmed match that never reached Executed", async () => {
      const now = new Date("2026-07-01T12:00:00.000Z");
      const service = createMarketplaceMatchService({ now: () => now });
      const matchId = new Types.ObjectId();
      await SwapMarketplaceMatch.create({
        _id: matchId,
        academicTermId: new Types.ObjectId().toString(),
        matchType: "direct",
        status: "AwaitingConfirmation",
        candidateKey: "a|b",
        preferenceFingerprint: "fp",
        participants: [
          {
            requestId: new Types.ObjectId(),
            studentProfileId: new Types.ObjectId(),
            studentUserId: "u-a",
            anonymousLabel: "Participant A",
            currentGroup: "1",
            destinationGroup: "2",
            currentTemplateId: new Types.ObjectId(),
            destinationTemplateId: new Types.ObjectId(),
            scheduleId: new Types.ObjectId().toString(),
            scheduleRevision: 1,
            confirmationStatus: "Confirmed",
            confirmedAt: now,
            declinedAt: null,
          },
          {
            requestId: new Types.ObjectId(),
            studentProfileId: new Types.ObjectId(),
            studentUserId: "u-b",
            anonymousLabel: "Participant B",
            currentGroup: "2",
            destinationGroup: "1",
            currentTemplateId: new Types.ObjectId(),
            destinationTemplateId: new Types.ObjectId(),
            scheduleId: new Types.ObjectId().toString(),
            scheduleRevision: 1,
            confirmationStatus: "Confirmed",
            confirmedAt: now,
            declinedAt: null,
          },
        ],
        proposedAt: now,
        expiresAt: new Date(now.getTime() + 60_000),
      });

      // Intentional recovery failure (missing schedules/term): assert termination without stderr noise.
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
      try {
        const result = await service.recoverFullyConfirmedMatches();
        expect(Array.isArray(result.executedMatchIds)).toBe(true);
        const match = await SwapMarketplaceMatch.findById(matchId).lean();
        // Without live schedules the recovery path must terminate (invalidate), not leave
        // an all-confirmed AwaitingConfirmation match stuck forever.
        expect(match?.status).not.toBe("AwaitingConfirmation");
        expect(consoleError).toHaveBeenCalled();
      } finally {
        consoleError.mockRestore();
      }
    });
  },
);
