import { randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountIdentity, StudentProfile } from "../accounts/model.js";
import { Course } from "../courses/model.js";
import { Notification } from "../notifications/model.js";
import { CourseOffering } from "../offerings/model.js";
import { ScheduleWorkflow, StandardScheduleTemplate, StudentSchedule } from "../schedules/model.js";
import { scheduleStage } from "../schedules/visibility.js";
import { AcademicTerm } from "../terms/model.js";
import { MARKETPLACE_MATCH_BATCH_SIZE } from "./match-algorithm.js";
import {
  SwapMarketplaceMatch,
  SwapMarketplaceRematchJob,
  SwapMatchReservation,
  SwapMatchSuppression,
} from "./match-model.js";
import {
  activeMatchesForTerm,
  addMarketplaceStudents,
  caller,
  captureExchangeState,
  createAcademicTerm,
  createMarketplaceFixture,
  fixtureCoordinator,
  participantKeys,
  slotCounts,
  type MarketplaceFixture,
  type MarketplaceStudentSpec,
} from "./match-marketplace-test-fixtures.js";
import { bindMarketplaceRematchScanner, processMarketplaceRematchJobs } from "./match-rematch.js";
import {
  MARKETPLACE_SYSTEM_ACTOR,
  createMarketplaceMatchService,
  marketplaceMatchService,
} from "./match-service.js";
import { SwapRequest } from "./model.js";
import { createRequestsService } from "./service.js";

type ServiceOverrides = NonNullable<Parameters<typeof createMarketplaceMatchService>[0]>;

const DIRECT_PAIR: MarketplaceStudentSpec[] = [
  { key: "a", group: "1", desired: ["2"] },
  { key: "b", group: "2", desired: ["1"] },
];
const CIRCLE: MarketplaceStudentSpec[] = [
  { key: "a", group: "1", desired: ["2"] },
  { key: "b", group: "2", desired: ["3"] },
  { key: "c", group: "3", desired: ["1"] },
];
/** a↔b and a↔c are both valid direct exchanges; b is older than c. */
const COMPETING_PAIRS: MarketplaceStudentSpec[] = [
  { key: "a", group: "1", desired: ["2"] },
  { key: "b", group: "2", desired: ["1"] },
  { key: "c", group: "2", desired: ["1"] },
];

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "Smart Schedule Swap Marketplace on real MongoDB transactions",
  { timeout: 120_000 },
  () => {
    // MongoDB database names are limited to 63 characters.
    const databaseName = `chronos_marketplace_repair_test_${randomUUID().replaceAll("-", "").slice(0, 24)}`;
    const rematchCalls: string[] = [];

    function service(overrides: ServiceOverrides = {}) {
      return createMarketplaceMatchService({
        enqueueRematch: async (academicTermId) => {
          rematchCalls.push(academicTermId);
        },
        ...overrides,
      });
    }
    const marketplace = service();

    function requestsServiceFor() {
      return createRequestsService({
        enqueueMarketplaceRematch: async (academicTermId: string) => {
          rematchCalls.push(academicTermId);
        },
        invalidateMarketplaceMatchesForRequests: (requestIds, reason, session) =>
          marketplace.invalidateMatchesForRequestIds(requestIds, reason, session),
        invalidateMarketplaceMatchesForStudents: (userIds, reason, session) =>
          marketplace.invalidateMatchesForStudentUserIds(userIds, reason, session),
      });
    }

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5000,
      });
      if (mongoose.connection.name !== databaseName) {
        throw new Error("Refusing to run against a non-test database.");
      }
      await Promise.all([
        AccountIdentity.init(),
        StudentProfile.init(),
        Course.init(),
        CourseOffering.init(),
        AcademicTerm.init(),
        StandardScheduleTemplate.init(),
        StudentSchedule.init(),
        ScheduleWorkflow.init(),
        SwapRequest.init(),
        SwapMarketplaceMatch.init(),
        SwapMatchReservation.init(),
        SwapMatchSuppression.init(),
        SwapMarketplaceRematchJob.init(),
        Notification.init(),
      ]);
      // Fail fast when the server cannot run multi-document transactions.
      const session = await mongoose.startSession();
      try {
        session.startTransaction();
        await SwapMarketplaceRematchJob.create(
          [{ academicTermId: "transaction-probe", nextAttemptAt: new Date() }],
          { session },
        );
        await session.abortTransaction();
      } finally {
        await session.endSession();
      }
      expect(await SwapMarketplaceRematchJob.countDocuments()).toBe(0);
    }, 60_000);

    afterAll(async () => {
      bindMarketplaceRematchScanner((academicTermId) =>
        marketplaceMatchService.scanAndProposeMatches(academicTermId),
      );
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_marketplace_repair_test_[a-f\d]{24}$/.test(mongoose.connection.name)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    }, 60_000);

    beforeEach(() => {
      rematchCalls.length = 0;
    });

    async function proposeOnly(f: MarketplaceFixture, svc = marketplace) {
      const { createdMatchIds } = await svc.scanAndProposeMatches(f.termId);
      expect(createdMatchIds).toHaveLength(1);
      return createdMatchIds[0]!;
    }

    async function loadMatch(matchId: string) {
      const match = await SwapMarketplaceMatch.findById(matchId).lean();
      if (!match) throw new Error(`Missing match ${matchId}`);
      return match;
    }

    async function confirmAll(f: MarketplaceFixture, matchId: string, keys: readonly string[]) {
      let last;
      for (const key of keys) last = await marketplace.confirmMatch(caller(f, key), matchId);
      return last!;
    }

    async function executedNotifications(matchId: string) {
      return Notification.find({
        "source.entityId": matchId,
        type: "requests.marketplace-match-executed",
      }).lean();
    }

    async function notificationsOfType(matchId: string, type: string) {
      return (await Notification.find({ "source.entityId": matchId, type }).lean())
        .map((notification) => notification.recipientUserId)
        .sort();
    }

    function userIdsOf(f: MarketplaceFixture, keys: readonly string[]) {
      return keys.map((key) => f.student(key).userId).sort();
    }

    async function assertExecuted(
      f: MarketplaceFixture,
      matchId: string,
      destinations: Record<string, string>,
    ) {
      const match = await loadMatch(matchId);
      expect(match.status).toBe("Executed");
      expect(match.executedAt).toBeInstanceOf(Date);
      for (const [key, destination] of Object.entries(destinations)) {
        const student = f.student(key);
        const schedule = await StudentSchedule.findById(student.scheduleId).lean();
        const template = f.templates.get(destination)!;
        expect(schedule).toMatchObject({
          revision: 2,
          groupNumber: destination,
          standardTemplateId: template.id.toString(),
          validation: { revision: 2, checkedBy: MARKETPLACE_SYSTEM_ACTOR, blockingIssues: [] },
        });
        expect(schedule!.assignments).toEqual(template.assignments);

        const workflow = await ScheduleWorkflow.findOne({
          studentUserId: student.userId,
          academicTermId: f.termId,
        }).lean();
        const swaps = workflow!.actions.filter((action) => action.action === "swap-completed");
        expect(swaps).toHaveLength(1);
        expect(swaps[0]).toMatchObject({
          actorUserId: MARKETPLACE_SYSTEM_ACTOR,
          sourceId: student.scheduleId,
          revision: 2,
        });
        expect(swaps[0]!.reason).toContain(matchId);
        expect(scheduleStage("standard", student.scheduleId, 2, workflow!.actions)).toBe(
          "processed",
        );

        const request = await SwapRequest.findById(student.requestId).lean();
        expect(request).toMatchObject({ status: "Completed", completionSource: "marketplace" });
        expect(request!.marketplaceMatchId?.toString()).toBe(matchId);
        expect((await StudentProfile.findById(student.profileId).lean())!.studyGroup).toBe(
          destination,
        );
      }
      expect(await SwapMatchReservation.countDocuments({ matchId: match._id })).toBe(0);
      const executed = await executedNotifications(matchId);
      expect(executed.map((notification) => notification.recipientUserId).sort()).toEqual(
        userIdsOf(f, Object.keys(destinations)),
      );
    }

    async function assertNoExchange(
      f: MarketplaceFixture,
      matchId: string,
      before: Awaited<ReturnType<typeof captureExchangeState>>,
      keys: readonly string[],
    ) {
      const after = await captureExchangeState(f, keys);
      expect(after.schedules).toEqual(before.schedules);
      expect(after.workflows).toEqual(before.workflows);
      expect(after.profiles).toEqual(before.profiles);
      expect(after.slots).toEqual(before.slots);
      expect(after.requests.every((request) => request.status === "Open")).toBe(true);
      expect(await executedNotifications(matchId)).toHaveLength(0);
    }

    // 1
    it("generates, confirms and executes a direct two-student exchange exactly once", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const slotsBefore = await slotCounts(f.termId);
      const matchId = await proposeOnly(f);

      const proposed = await loadMatch(matchId);
      expect(proposed).toMatchObject({ matchType: "direct", status: "AwaitingConfirmation" });
      expect(
        proposed.participants.map((participant) => [
          f.keyForUser(participant.studentUserId),
          participant.currentGroup,
          participant.destinationGroup,
          participant.confirmationStatus,
        ]),
      ).toEqual([
        ["a", "1", "2", "Pending"],
        ["b", "2", "1", "Pending"],
      ]);
      expect(await SwapMatchReservation.countDocuments({ matchId: proposed._id })).toBe(2);
      expect(await notificationsOfType(matchId, "requests.marketplace-match-proposed")).toEqual(
        userIdsOf(f, ["a", "b"]),
      );

      const first = await marketplace.confirmMatch(caller(f, "a"), matchId);
      expect(first).toMatchObject({
        status: "AwaitingConfirmation",
        confirmedCount: 1,
        viewerConfirmationStatus: "Confirmed",
      });
      const final = await marketplace.confirmMatch(caller(f, "b"), matchId);
      expect(final).toMatchObject({ status: "Executed", confirmedCount: 2 });

      await assertExecuted(f, matchId, { a: "2", b: "1" });
      expect(await slotCounts(f.termId)).toEqual(slotsBefore);
      expect(rematchCalls).toContain(f.termId);
    });

    // 2
    it("executes a three-student circular exchange to the correct destinations", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE });
      const matchId = await proposeOnly(f);
      const match = await loadMatch(matchId);
      expect(match.matchType).toBe("circular");
      expect(match.participants).toHaveLength(3);
      const byKey = Object.fromEntries(
        match.participants.map((participant) => [
          f.keyForUser(participant.studentUserId),
          participant.destinationGroup,
        ]),
      );
      expect(byKey).toEqual({ a: "2", b: "3", c: "1" });

      const final = await confirmAll(f, matchId, ["a", "b", "c"]);
      expect(final.status).toBe("Executed");
      await assertExecuted(f, matchId, { a: "2", b: "3", c: "1" });
    });

    // 3
    it("matches preferences that list multiple desired groups", async () => {
      const f = await createMarketplaceFixture({
        students: [
          { key: "a", group: "1", desired: ["3", "2"] },
          { key: "b", group: "3", desired: ["2", "1"] },
        ],
      });
      const matchId = await proposeOnly(f);
      expect((await loadMatch(matchId)).matchType).toBe("direct");
      await confirmAll(f, matchId, ["a", "b"]);
      await assertExecuted(f, matchId, { a: "3", b: "1" });
    });

    // 4
    it("executes a full-capacity direct exchange without touching seat counters", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR, fullCapacity: true });
      const before = await slotCounts(f.termId);
      const occupied = before.filter((slot) => slot.assignedStudentCount > 0);
      expect(occupied.length).toBeGreaterThan(0);
      expect(occupied.every((slot) => slot.assignedStudentCount === slot.maximumCapacity)).toBe(
        true,
      );

      const matchId = await proposeOnly(f);
      await confirmAll(f, matchId, ["a", "b"]);
      await assertExecuted(f, matchId, { a: "2", b: "1" });
      expect(await slotCounts(f.termId)).toEqual(before);
    });

    // 5
    it("executes a full-capacity circular exchange without touching seat counters", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE, fullCapacity: true });
      const before = await slotCounts(f.termId);
      expect(
        before.every((slot) => slot.assignedStudentCount === 1 && slot.maximumCapacity === 1),
      ).toBe(true);

      const matchId = await proposeOnly(f);
      await confirmAll(f, matchId, ["a", "b", "c"]);
      await assertExecuted(f, matchId, { a: "2", b: "3", c: "1" });
      expect(await slotCounts(f.termId)).toEqual(before);
    });

    // 6
    it("changes no schedule, workflow, request or seat before every participant confirms", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE });
      const matchId = await proposeOnly(f);
      const before = await captureExchangeState(f, ["a", "b", "c"]);

      for (const key of ["a", "b"]) {
        const view = await marketplace.confirmMatch(caller(f, key), matchId);
        expect(view.status).toBe("AwaitingConfirmation");
        const now = await captureExchangeState(f, ["a", "b", "c"]);
        expect(now.schedules).toEqual(before.schedules);
        expect(now.workflows).toEqual(before.workflows);
        expect(now.requests).toEqual(before.requests);
        expect(now.reservations).toEqual(before.reservations);
        expect(now.profiles).toEqual(before.profiles);
        expect(now.slots).toEqual(before.slots);
      }
      expect((await loadMatch(matchId)).participants.map((p) => p.confirmationStatus)).toEqual([
        "Confirmed",
        "Confirmed",
        "Pending",
      ]);
      expect(await executedNotifications(matchId)).toHaveLength(0);
    });

    // 7
    it("decline releases reservations, keeps requests Open, enqueues a rematch and allows an alternative", async () => {
      const f = await createMarketplaceFixture({ students: COMPETING_PAIRS });
      const firstId = await proposeOnly(f);
      const first = await loadMatch(firstId);
      expect(participantKeys(f, first).sort()).toEqual(["a", "b"]);

      const declined = await marketplace.declineMatch(caller(f, "b"), firstId);
      expect(declined).toMatchObject({ status: "Declined", viewerConfirmationStatus: "Declined" });
      expect(await SwapMatchReservation.countDocuments({ matchId: first._id })).toBe(0);
      for (const key of ["a", "b", "c"]) {
        expect((await SwapRequest.findById(f.student(key).requestId).lean())!.status).toBe("Open");
      }
      expect(
        await SwapMatchSuppression.countDocuments({
          candidateKey: first.candidateKey,
          preferenceFingerprint: first.preferenceFingerprint,
          academicTermId: f.termId,
          reason: "declined",
        }),
      ).toBe(1);
      expect(await notificationsOfType(firstId, "requests.marketplace-match-declined")).toEqual(
        userIdsOf(f, ["a", "b"]),
      );
      expect(rematchCalls).toEqual([f.termId]);

      const alternativeId = await proposeOnly(f);
      const alternative = await loadMatch(alternativeId);
      expect(participantKeys(f, alternative).sort()).toEqual(["a", "c"]);
      expect(alternative.candidateKey).not.toBe(first.candidateKey);
    });

    // 8
    it("withdrawing an open preference invalidates its active match", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "b"), matchId);
      const before = await captureExchangeState(f, ["a", "b"]);

      await expect(
        requestsServiceFor().withdrawSwapRequest(
          caller(f, "a"),
          f.student("a").requestId!.toString(),
        ),
      ).resolves.toMatchObject({ status: "Withdrawn" });

      const match = await loadMatch(matchId);
      expect(match.status).toBe("Invalidated");
      expect(match.terminalReason).toContain("withdrew");
      expect(await SwapMatchReservation.countDocuments({ matchId: match._id })).toBe(0);
      expect(await notificationsOfType(matchId, "requests.marketplace-match-invalidated")).toEqual(
        userIdsOf(f, ["a", "b"]),
      );
      expect((await SwapRequest.findById(f.student("b").requestId).lean())!.status).toBe("Open");
      await expect(marketplace.confirmMatch(caller(f, "b"), matchId)).rejects.toMatchObject({
        status: 409,
      });
      const after = await captureExchangeState(f, ["a", "b"]);
      expect(after.schedules).toEqual(before.schedules);
      expect(after.workflows).toEqual(before.workflows);
      expect(rematchCalls).toContain(f.termId);
    });

    // 9
    it("expires due matches, releases reservations, suppresses the candidate and rematches once the suppression lapses", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await SwapMarketplaceMatch.updateOne(
        { _id: matchId },
        { $set: { expiresAt: new Date(Date.now() - 60_000) } },
      );

      const { expiredMatchIds } = await marketplace.expireDueMatches();
      expect(expiredMatchIds).toContain(matchId);
      const match = await loadMatch(matchId);
      expect(match.status).toBe("Expired");
      expect(await SwapMatchReservation.countDocuments({ matchId: match._id })).toBe(0);
      expect(
        await SwapMatchSuppression.findOne({ candidateKey: match.candidateKey }).lean(),
      ).toMatchObject({ reason: "expired" });
      expect(await notificationsOfType(matchId, "requests.marketplace-match-expired")).toEqual(
        userIdsOf(f, ["a", "b"]),
      );
      expect(rematchCalls).toContain(f.termId);
      await expect(marketplace.confirmMatch(caller(f, "a"), matchId)).rejects.toMatchObject({
        status: 409,
      });

      expect((await marketplace.scanAndProposeMatches(f.termId)).createdMatchIds).toEqual([]);
      const later = service({ now: () => new Date(Date.now() + 25 * 60 * 60 * 1000) });
      const rematchId = await proposeOnly(f, later);
      expect(rematchId).not.toBe(matchId);
      expect(participantKeys(f, await loadMatch(rematchId)).sort()).toEqual(["a", "b"]);
    });

    // 10
    it("leaves deactivated accounts out of candidate generation", async () => {
      const f = await createMarketplaceFixture({ students: COMPETING_PAIRS });
      await AccountIdentity.updateOne({ _id: f.student("b").userId }, { $set: { active: false } });

      const matchId = await proposeOnly(f);
      expect(participantKeys(f, await loadMatch(matchId)).sort()).toEqual(["a", "c"]);
      expect(
        await SwapMatchReservation.countDocuments({ requestId: f.student("b").requestId }),
      ).toBe(0);
      expect(
        await SwapMarketplaceMatch.countDocuments({
          "participants.studentUserId": f.student("b").userId,
        }),
      ).toBe(0);
    });

    // 11
    it("invalidates on final confirmation when a participant was deactivated after proposal", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "b"), matchId);
      const before = await captureExchangeState(f, ["a", "b"]);
      await AccountIdentity.updateOne({ _id: f.student("b").userId }, { $set: { active: false } });

      await expect(marketplace.confirmMatch(caller(f, "a"), matchId)).rejects.toMatchObject({
        status: 409,
      });
      const match = await loadMatch(matchId);
      expect(match.status).toBe("Invalidated");
      expect(match.terminalReason).toContain("no longer eligible");
      expect(await SwapMatchReservation.countDocuments({ matchId: match._id })).toBe(0);
      await assertNoExchange(f, matchId, before, ["a", "b"]);
      expect(await notificationsOfType(matchId, "requests.marketplace-match-invalidated")).toEqual(
        userIdsOf(f, ["a", "b"]),
      );
    });

    // 12
    it("never partially executes a circular exchange when enrollment becomes inactive mid-match", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE });
      const matchId = await proposeOnly(f);
      await confirmAll(f, matchId, ["a", "b"]);
      const before = await captureExchangeState(f, ["a", "b", "c"]);
      await StudentProfile.updateOne(
        { _id: f.student("b").profileId },
        { $set: { enrollmentStatus: "inactive" } },
      );
      const inactive = await captureExchangeState(f, ["a", "b", "c"]);

      await expect(marketplace.confirmMatch(caller(f, "c"), matchId)).rejects.toMatchObject({
        status: 409,
      });
      expect((await loadMatch(matchId)).status).toBe("Invalidated");
      await assertNoExchange(f, matchId, inactive, ["a", "b", "c"]);
      expect(inactive.schedules).toEqual(before.schedules);
    });

    // 13
    it("invalidates without partial writes when a schedule revision went stale", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "a"), matchId);
      const b = f.student("b");
      await StudentSchedule.updateOne(
        { _id: b.scheduleId },
        { $set: { revision: 2, "validation.revision": 2 } },
      );
      await ScheduleWorkflow.updateOne(
        { studentUserId: b.userId, academicTermId: f.termId },
        {
          $push: {
            actions: {
              action: "schedule-assigned",
              occurredAt: new Date(),
              actorUserId: fixtureCoordinator.id,
              actorRole: "coordinator",
              sourceId: b.scheduleId,
              revision: 2,
            },
          },
        },
      );
      const before = await captureExchangeState(f, ["a", "b"]);

      await expect(marketplace.confirmMatch(caller(f, "b"), matchId)).rejects.toMatchObject({
        status: 409,
      });
      expect((await loadMatch(matchId)).status).toBe("Invalidated");
      await assertNoExchange(f, matchId, before, ["a", "b"]);
      expect(before.schedules.map((schedule) => schedule.revision).sort()).toEqual([1, 2]);
    });

    it("invalidates without partial writes when a destination template is unpublished", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "a"), matchId);
      await StandardScheduleTemplate.updateOne(
        { _id: f.templates.get("2")!.id },
        { $set: { published: false } },
      );
      const before = await captureExchangeState(f, ["a", "b"]);

      await expect(marketplace.confirmMatch(caller(f, "b"), matchId)).rejects.toMatchObject({
        status: 409,
      });
      expect((await loadMatch(matchId)).status).toBe("Invalidated");
      await assertNoExchange(f, matchId, before, ["a", "b"]);
      expect(before.schedules.every((schedule) => schedule.revision === 1)).toBe(true);
    });

    // 14
    it("refuses to execute or propose after the university swap deadline", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "a"), matchId);
      await AcademicTerm.updateOne(
        { _id: f.termId },
        { $set: { swapDeadline: new Date(Date.now() - 60_000) } },
      );
      const before = await captureExchangeState(f, ["a", "b"]);

      await expect(marketplace.confirmMatch(caller(f, "b"), matchId)).rejects.toMatchObject({
        status: 403,
        message: expect.stringContaining("deadline"),
      });
      expect((await loadMatch(matchId)).status).toBe("Invalidated");
      await assertNoExchange(f, matchId, before, ["a", "b"]);
      expect((await marketplace.scanAndProposeMatches(f.termId)).createdMatchIds).toEqual([]);
    });

    // 15
    it("declares the marketplace uniqueness and scan indexes", async () => {
      const hasIndex = (
        indexes: { key: Record<string, unknown>; unique?: boolean }[],
        key: Record<string, number>,
        unique: boolean,
      ) =>
        indexes.some(
          (index) =>
            JSON.stringify(index.key) === JSON.stringify(key) && Boolean(index.unique) === unique,
        );
      const [reservations, suppressions, jobs, requests] = await Promise.all([
        SwapMatchReservation.collection.indexes(),
        SwapMatchSuppression.collection.indexes(),
        SwapMarketplaceRematchJob.collection.indexes(),
        SwapRequest.collection.indexes(),
      ]);
      expect(hasIndex(reservations as never, { requestId: 1 }, true)).toBe(true);
      expect(
        hasIndex(
          suppressions as never,
          { candidateKey: 1, preferenceFingerprint: 1, academicTermId: 1 },
          true,
        ),
      ).toBe(true);
      expect(hasIndex(jobs as never, { academicTermId: 1 }, true)).toBe(true);
      expect(
        hasIndex(requests as never, { status: 1, academicTermId: 1, createdAt: 1, _id: 1 }, false),
      ).toBe(true);
    });

    // 16
    it("keeps at most one active reservation per request under concurrent proposals", async () => {
      const f = await createMarketplaceFixture({
        students: [
          { key: "a", group: "1", desired: ["2", "3"] },
          { key: "b", group: "2", desired: ["1"] },
          { key: "c", group: "3", desired: ["1"] },
          { key: "d", group: "2", desired: ["1"] },
        ],
      });
      const scanners = Array.from({ length: 4 }, () => service());
      const results = await Promise.allSettled(
        scanners.map((scanner) => scanner.scanAndProposeMatches(f.termId)),
      );
      expect(results.filter((result) => result.status === "rejected")).toEqual([]);

      const active = await activeMatchesForTerm(f.termId);
      expect(active).toHaveLength(1);
      const reservedIds = active.flatMap((match) =>
        match.participants.map((participant) => participant.requestId.toString()),
      );
      expect(new Set(reservedIds).size).toBe(reservedIds.length);
      expect(participantKeys(f, active[0]!)).toContain("a");

      const reservations = await SwapMatchReservation.find({
        requestId: { $in: [...f.students.values()].map((student) => student.requestId) },
      }).lean();
      expect(reservations).toHaveLength(reservedIds.length);
      expect(
        reservations.every((row) => row.matchId.toString() === active[0]!._id.toString()),
      ).toBe(true);
      await expect(
        SwapMatchReservation.create({
          requestId: f.student("a").requestId!,
          matchId: new Types.ObjectId(),
          studentUserId: f.student("a").userId,
        }),
      ).rejects.toMatchObject({ code: 11000 });
    });

    // 17
    it("executes at most once under concurrent final confirmations", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE });
      const matchId = await proposeOnly(f);
      await confirmAll(f, matchId, ["a", "b"]);

      const results = await Promise.allSettled(
        Array.from({ length: 3 }, () => service().confirmMatch(caller(f, "c"), matchId)),
      );
      const fulfilled = results.filter((result) => result.status === "fulfilled");
      expect(fulfilled).toHaveLength(1);
      expect((fulfilled[0] as PromiseFulfilledResult<{ status: string }>).value.status).toBe(
        "Executed",
      );
      for (const result of results) {
        if (result.status === "rejected") expect(result.reason).toMatchObject({ status: 409 });
      }
      await assertExecuted(f, matchId, { a: "2", b: "3", c: "1" });
      expect(await executedNotifications(matchId)).toHaveLength(3);
      expect((await marketplace.recoverFullyConfirmedMatches()).executedMatchIds).not.toContain(
        matchId,
      );
    });

    it("never double-executes when every participant confirms simultaneously", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      const results = await Promise.allSettled([
        service().confirmMatch(caller(f, "a"), matchId),
        service().confirmMatch(caller(f, "b"), matchId),
      ]);
      expect(results.some((result) => result.status === "fulfilled")).toBe(true);
      const match = await loadMatch(matchId);
      if (match.status !== "Executed") {
        expect(match.status).toBe("AwaitingConfirmation");
        const pending = match.participants.find((p) => p.confirmationStatus === "Pending")!;
        await marketplace.confirmMatch(caller(f, f.keyForUser(pending.studentUserId)), matchId);
      }
      await assertExecuted(f, matchId, { a: "2", b: "1" });
    });

    // 18
    it("treats duplicate confirmations as idempotent before and after execution", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "a"), matchId);
      const firstConfirmedAt = (await loadMatch(matchId)).participants[0]!.confirmedAt;

      const repeat = await marketplace.confirmMatch(caller(f, "a"), matchId);
      expect(repeat).toMatchObject({ status: "AwaitingConfirmation", confirmedCount: 1 });
      const concurrent = await Promise.allSettled([
        service().confirmMatch(caller(f, "a"), matchId),
        service().confirmMatch(caller(f, "a"), matchId),
      ]);
      expect(concurrent.every((result) => result.status === "fulfilled")).toBe(true);
      expect((await loadMatch(matchId)).participants[0]!.confirmedAt).toEqual(firstConfirmedAt);

      await marketplace.confirmMatch(caller(f, "b"), matchId);
      await assertExecuted(f, matchId, { a: "2", b: "1" });
      for (const key of ["a", "b"]) {
        await expect(marketplace.confirmMatch(caller(f, key), matchId)).rejects.toMatchObject({
          status: 409,
        });
      }
      await assertExecuted(f, matchId, { a: "2", b: "1" });
    });

    // 19
    it.each([1, 2, 3])("resolves a confirm-versus-decline race cleanly (round %i)", async () => {
      const f = await createMarketplaceFixture({ students: DIRECT_PAIR });
      const matchId = await proposeOnly(f);
      await marketplace.confirmMatch(caller(f, "a"), matchId);
      const before = await captureExchangeState(f, ["a", "b"]);

      const [confirm, decline] = await Promise.allSettled([
        service().confirmMatch(caller(f, "b"), matchId),
        service().declineMatch(caller(f, "a"), matchId),
      ]);
      expect([confirm.status, decline.status].filter((s) => s === "fulfilled")).toHaveLength(1);
      const match = await loadMatch(matchId);
      if (confirm.status === "fulfilled") {
        expect(match.status).toBe("Executed");
        expect(decline).toMatchObject({ status: "rejected", reason: { status: 409 } });
        await assertExecuted(f, matchId, { a: "2", b: "1" });
      } else {
        expect(match.status).toBe("Declined");
        expect(confirm).toMatchObject({ status: "rejected", reason: { status: 409 } });
        expect(await SwapMatchReservation.countDocuments({ matchId: match._id })).toBe(0);
        await assertNoExchange(f, matchId, before, ["a", "b"]);
      }
    });

    // 20
    describe("execution failure injection", () => {
      const cases = [
        { stage: "match-status", students: DIRECT_PAIR },
        { stage: "schedule-update-0", students: DIRECT_PAIR },
        { stage: "schedule-update-1", students: DIRECT_PAIR },
        { stage: "schedule-update-1", students: CIRCLE },
        { stage: "schedule-update-2", students: CIRCLE },
        { stage: "workflow-update", students: DIRECT_PAIR },
        { stage: "request-complete", students: DIRECT_PAIR },
        { stage: "reservation-release", students: DIRECT_PAIR },
        { stage: "notification", students: CIRCLE },
        { stage: "notification", students: DIRECT_PAIR },
      ] as const;

      it.each(cases)(
        "rolls back every write when $stage fails ($students.length participants)",
        async ({ stage, students }) => {
          const f = await createMarketplaceFixture({ students });
          const keys = students.map((student) => student.key);
          const matchId = await proposeOnly(f);
          const last = keys.at(-1)!;
          await confirmAll(f, matchId, keys.slice(0, -1));
          const before = await captureExchangeState(f, keys);
          const matchBefore = await loadMatch(matchId);

          const seen: string[] = [];
          const failing = service({
            executionWriteHook: async (current) => {
              seen.push(current);
              if (current === stage) throw new Error(`Injected failure at ${current}`);
            },
          });
          // Keep intentional failure-injection covered without filling stderr with expected errors.
          const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
          try {
            await expect(failing.confirmMatch(caller(f, last), matchId)).rejects.toThrow(
              `Injected failure at ${stage}`,
            );
          } finally {
            consoleError.mockRestore();
          }
          expect(seen.at(-1)).toBe(stage);
          if (stage === "notification") {
            expect(seen).toEqual(
              expect.arrayContaining([
                "match-status",
                "schedule-update-0",
                "workflow-update",
                "request-complete",
                "reservation-release",
              ]),
            );
          }

          const after = await captureExchangeState(f, keys);
          expect(after).toEqual(before);
          const matchAfter = await loadMatch(matchId);
          expect(matchAfter.status).toBe("AwaitingConfirmation");
          expect(matchAfter.participants.map((p) => p.confirmationStatus)).toEqual(
            matchBefore.participants.map((p) => p.confirmationStatus),
          );
          expect(await executedNotifications(matchId)).toHaveLength(0);
          expect(
            await SwapRequest.countDocuments({
              _id: { $in: keys.map((key) => f.student(key).requestId) },
              status: "Completed",
            }),
          ).toBe(0);

          const recovered = await marketplace.confirmMatch(caller(f, last), matchId);
          expect(recovered.status).toBe("Executed");
          const destinations = Object.fromEntries(
            matchAfter.participants.map((participant) => [
              f.keyForUser(participant.studentUserId),
              participant.destinationGroup,
            ]),
          );
          await assertExecuted(f, matchId, destinations);
        },
      );
    });

    // 21
    it("automatically proposes an alternative from the rematch job after a decline", async () => {
      const f = await createMarketplaceFixture({ students: COMPETING_PAIRS });
      const automatic = createMarketplaceMatchService();
      bindMarketplaceRematchScanner((academicTermId) =>
        automatic.scanAndProposeMatches(academicTermId),
      );
      await SwapMarketplaceRematchJob.deleteMany({});

      const firstId = await proposeOnly(f, automatic);
      expect(participantKeys(f, await loadMatch(firstId)).sort()).toEqual(["a", "b"]);
      await automatic.declineMatch(caller(f, "b"), firstId);
      const job = await SwapMarketplaceRematchJob.findOne({ academicTermId: f.termId }).lean();
      expect(job).toMatchObject({ status: "pending" });
      expect(job!.nextAttemptAt.getTime()).toBeLessThanOrEqual(Date.now());
      expect(await activeMatchesForTerm(f.termId)).toHaveLength(0);

      await processMarketplaceRematchJobs(100);
      const active = await activeMatchesForTerm(f.termId);
      expect(active).toHaveLength(1);
      expect(participantKeys(f, active[0]!).sort()).toEqual(["a", "c"]);
      const idle = await SwapMarketplaceRematchJob.findOne({ academicTermId: f.termId }).lean();
      expect(idle).toMatchObject({ status: "pending", lastError: null, attempts: 1 });
      expect(idle!.nextAttemptAt.getUTCFullYear()).toBe(9999);
    });

    // 22
    it("paginates coordinator oversight beyond 200 matches with independent term choices", async () => {
      const primary = await createAcademicTerm();
      const secondary = await createAcademicTerm();
      const base = Date.now();
      const syntheticMatch = (academicTermId: string, index: number) => ({
        academicTermId,
        matchType: index % 2 === 0 ? "direct" : "circular",
        status: "AwaitingConfirmation",
        candidateKey: `synthetic-${academicTermId}-${index}`,
        preferenceFingerprint: `fingerprint-${index}`,
        participants: [0, 1].map((slot) => ({
          requestId: new Types.ObjectId(),
          studentProfileId: new Types.ObjectId(),
          studentUserId: new Types.ObjectId().toString(),
          anonymousLabel: slot === 0 ? "Participant A" : "Participant B",
          currentGroup: String(slot + 1),
          destinationGroup: String(2 - slot),
          currentTemplateId: new Types.ObjectId(),
          destinationTemplateId: new Types.ObjectId(),
          scheduleId: new Types.ObjectId().toString(),
          scheduleRevision: 1,
          confirmationStatus: "Pending",
        })),
        proposedAt: new Date(base - index * 1000),
        expiresAt: new Date(base + 24 * 60 * 60 * 1000),
      });
      await SwapMarketplaceMatch.insertMany(
        Array.from({ length: 205 }, (_, index) => syntheticMatch(primary.termId, index)),
      );
      await SwapMarketplaceMatch.insertMany(
        Array.from({ length: 3 }, (_, index) => syntheticMatch(secondary.termId, index)),
      );

      const pages = [];
      for (const page of [1, 2, 3]) {
        pages.push(
          await marketplace.getCoordinatorMatches(fixtureCoordinator, {
            academicTermId: primary.termId,
            page,
            pageSize: 100,
          }),
        );
      }
      expect(pages.map((page) => page.items.length)).toEqual([100, 100, 5]);
      expect(pages.every((page) => page.totalItems === 205 && page.totalPages === 3)).toBe(true);
      const ids = pages.flatMap((page) => page.items.map((item) => item.id));
      expect(new Set(ids).size).toBe(205);
      const proposed = pages.flatMap((page) => page.items.map((item) => item.proposedAt));
      expect([...proposed].sort().reverse()).toEqual(proposed);
      expect(pages[0]!.items.every((item) => item.academicTermId === primary.termId)).toBe(true);

      for (const page of pages) {
        const termIds = page.availableTerms.map((term) => term.id);
        expect(termIds).toEqual(expect.arrayContaining([primary.termId, secondary.termId]));
      }
      const empty = await marketplace.getCoordinatorMatches(fixtureCoordinator, {
        academicTermId: primary.termId,
        status: "Executed",
      });
      expect(empty).toMatchObject({ items: [], totalItems: 0, totalPages: 1 });
      expect(empty.availableTerms.map((term) => term.id)).toEqual(
        expect.arrayContaining([primary.termId, secondary.termId]),
      );
      const defaults = await marketplace.getCoordinatorMatches(fixtureCoordinator, {
        academicTermId: primary.termId,
      });
      expect(defaults).toMatchObject({ pageSize: 50, totalPages: 5, totalItems: 205 });
      await expect(
        marketplace.getCoordinatorMatches({ ...fixtureCoordinator, role: "advisor" }),
      ).rejects.toMatchObject({ status: 403 });
    });

    // 23
    it("still matches a late mutual pair behind more than 500 open requests in one partition", async () => {
      const fillerCount = 520;
      const students: MarketplaceStudentSpec[] = [
        ...Array.from({ length: fillerCount }, (_, index) => ({
          key: `filler${index}`,
          group: "1",
          desired: ["2"],
        })),
        { key: "late-x", group: "3", desired: ["4"] },
        { key: "late-y", group: "4", desired: ["3"] },
      ];
      const f = await createMarketplaceFixture({ groups: ["1", "2", "3", "4"], students });
      expect(await SwapRequest.countDocuments({ academicTermId: f.termId, status: "Open" })).toBe(
        fillerCount + 2,
      );
      const lateCreatedAt = (await SwapRequest.findById(f.student("late-x").requestId).lean())!
        .createdAt;
      expect(
        await SwapRequest.countDocuments({
          academicTermId: f.termId,
          createdAt: { $lt: lateCreatedAt },
        }),
      ).toBeGreaterThanOrEqual(MARKETPLACE_MATCH_BATCH_SIZE);

      const matchId = await proposeOnly(f);
      expect(participantKeys(f, await loadMatch(matchId)).sort()).toEqual(["late-x", "late-y"]);
    }, 240_000);

    // 24
    it("cleans up only lapsed suppressions, never re-proposes a suppressed unchanged cycle and still matches alternatives", async () => {
      const f = await createMarketplaceFixture({ students: COMPETING_PAIRS });
      const firstId = await proposeOnly(f);
      const first = await loadMatch(firstId);
      expect(participantKeys(f, first).sort()).toEqual(["a", "b"]);
      await marketplace.declineMatch(caller(f, "b"), firstId);

      await SwapMatchSuppression.create({
        candidateKey: `lapsed-${f.termId}`,
        preferenceFingerprint: "lapsed",
        academicTermId: f.termId,
        suppressedUntil: new Date(Date.now() - 60_000),
        reason: "declined",
      });
      const cleanup = await marketplace.cleanupExpiredSuppressions();
      expect(cleanup.deletedCount).toBeGreaterThanOrEqual(1);
      expect(await SwapMatchSuppression.exists({ candidateKey: `lapsed-${f.termId}` })).toBeNull();
      expect(
        await SwapMatchSuppression.exists({
          candidateKey: first.candidateKey,
          preferenceFingerprint: first.preferenceFingerprint,
        }),
      ).not.toBeNull();

      const secondId = await proposeOnly(f);
      const second = await loadMatch(secondId);
      expect(participantKeys(f, second).sort()).toEqual(["a", "c"]);
      await marketplace.declineMatch(caller(f, "c"), secondId);
      await marketplace.cleanupExpiredSuppressions();

      expect((await marketplace.scanAndProposeMatches(f.termId)).createdMatchIds).toEqual([]);
      expect(
        await SwapMarketplaceMatch.countDocuments({
          academicTermId: f.termId,
          candidateKey: { $in: [first.candidateKey, second.candidateKey] },
        }),
      ).toBe(2);

      await addMarketplaceStudents(f, [{ key: "d", group: "2", desired: ["1"] }]);
      const thirdId = await proposeOnly(f);
      expect(participantKeys(f, await loadMatch(thirdId)).sort()).toEqual(["a", "d"]);
    });

    // 25
    it("synchronizes studyGroup on marketplace execution", async () => {
      const f = await createMarketplaceFixture({ students: CIRCLE });
      for (const key of ["a", "b", "c"]) {
        expect((await StudentProfile.findById(f.student(key).profileId).lean())!.studyGroup).toBe(
          f.student(key).group,
        );
      }
      const matchId = await proposeOnly(f);
      await confirmAll(f, matchId, ["a", "b", "c"]);
      const groups = await StudentProfile.find({
        _id: { $in: ["a", "b", "c"].map((key) => f.student(key).profileId) },
      }).lean();
      expect(
        Object.fromEntries(
          groups.map((profile) => [f.keyForUser(profile.userId), profile.studyGroup]),
        ),
      ).toEqual({ a: "2", b: "3", c: "1" });
    });

    it("synchronizes studyGroup on the manual swap path", async () => {
      const f = await createMarketplaceFixture({
        students: [
          { key: "a", group: "1", desired: ["2"] },
          { key: "b", group: "2" },
        ],
      });
      await expect(
        requestsServiceFor().completeSwapRequest(
          caller(f, "b"),
          f.student("a").requestId!.toString(),
        ),
      ).resolves.toMatchObject({ status: "Completed", newGroupNumber: "1" });
      expect((await StudentProfile.findById(f.student("a").profileId).lean())!.studyGroup).toBe(
        "2",
      );
      expect((await StudentProfile.findById(f.student("b").profileId).lean())!.studyGroup).toBe(
        "1",
      );
      expect(await SwapRequest.findById(f.student("a").requestId).lean()).toMatchObject({
        status: "Completed",
        completionSource: "manual",
      });
    });
  },
);
