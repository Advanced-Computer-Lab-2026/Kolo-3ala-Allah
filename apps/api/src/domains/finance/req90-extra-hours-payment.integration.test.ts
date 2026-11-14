import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { confirmDeferredExtraHours, confirmPaidExtraHours, getOwnWallet } from "./service.js";
import { DeferredCharge, ExtraHoursRequest, WalletAccount, WalletTransaction } from "./model.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "REQ-90 wallet and REQ-91 gateway payment transactions",
  { timeout: 30000 },
  () => {
    const databaseName = `chronos_req90_test_${randomUUID().replaceAll("-", "")}`;
    const now = new Date("2026-11-07T10:00:00.000Z");

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5000,
      });
      await Promise.all([
        ExtraHoursRequest.init(),
        WalletAccount.init(),
        WalletTransaction.init(),
        DeferredCharge.init(),
      ]);
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_req90_test_[a-f\d]{32}$/.test(databaseName)
          )
            throw new Error("Refusing to remove a non-test database.");
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });

    async function createApproved(studentUserId: string, totalCost = 600) {
      return ExtraHoursRequest.create({
        studentUserId,
        academicTermId: "winter-2026",
        status: "awaiting-payment-choice",
        courses: [
          {
            courseCode: "CSEN 502",
            courseName: "Theory of Computation",
            creditHours: 6,
            pricePerHour: 100,
            subtotal: 600,
          },
        ],
        totalCost,
        approvedAt: new Date("2026-11-06T10:00:00.000Z"),
      });
    }

    async function seedWallet(studentUserId: string, balance: number) {
      await WalletAccount.create({ userId: studentUserId, balance });
      await WalletTransaction.create({
        userId: studentUserId,
        type: "refund-credit",
        amount: balance,
        occurredAt: new Date("2026-11-01T10:00:00.000Z"),
        related: { type: "payment", id: `credit-${studentUserId}`, label: "Fixture wallet credit" },
        resultingBalance: balance,
      });
    }

    it("debits once, activates approved courses and leaves installment records untouched", async () => {
      const studentUserId = "student-req90-paid";
      await seedWallet(studentUserId, 1500);
      const request = await createApproved(studentUserId);

      const result = await confirmPaidExtraHours(
        studentUserId,
        request._id.toString(),
        "wallet",
        now,
      );

      expect(result).toMatchObject({
        requestId: request._id.toString(),
        amount: 600,
        paidAt: now.toISOString(),
        resultingBalance: 900,
        activatedCourses: ["CSEN 502"],
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toMatchObject({
        balance: 900,
      });
      const debits = await WalletTransaction.find({
        userId: studentUserId,
        type: "payment-debit",
      }).lean();
      expect(debits).toHaveLength(1);
      expect(debits[0]).toMatchObject({
        amount: 600,
        occurredAt: now,
        resultingBalance: 900,
        related: { type: "request", id: request._id.toString() },
      });
      expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
        status: "paid",
        activatedAt: now,
        activatedCreditHours: 6,
        activeCourseCodes: ["CSEN 502"],
        paymentTransactionId: new mongoose.Types.ObjectId(result.paymentTransactionId!),
      });
      expect(await DeferredCharge.countDocuments({ requestId: request._id })).toBe(0);
      await expect(
        confirmPaidExtraHours(studentUserId, request._id.toString(), "wallet", now),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        confirmDeferredExtraHours(studentUserId, request._id.toString(), now),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await WalletTransaction.countDocuments({ userId: studentUserId, type: "payment-debit" }),
      ).toBe(1);
      expect(await getOwnWallet(studentUserId)).toMatchObject({ balance: 900 });
    });

    it("keeps the request and wallet unchanged when funds are insufficient", async () => {
      const studentUserId = "student-req90-insufficient";
      await seedWallet(studentUserId, 599);
      const request = await createApproved(studentUserId, 600);

      await expect(
        confirmPaidExtraHours(studentUserId, request._id.toString(), "wallet", now),
      ).rejects.toMatchObject({
        status: 409,
        message: "Your wallet balance is not enough to pay this request.",
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toMatchObject({
        balance: 599,
      });
      expect(
        await WalletTransaction.countDocuments({ userId: studentUserId, type: "payment-debit" }),
      ).toBe(0);
      expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
        status: "awaiting-payment-choice",
        activatedAt: null,
        activeCourseCodes: [],
      });
    });

    it("records a successful sandbox gateway payment without changing the wallet", async () => {
      const studentUserId = "student-req91-gateway";
      const request = await createApproved(studentUserId);
      const gatewayCharge = vi.fn(async () => ({
        status: "approved" as const,
        reference: "sandbox_507f1f77bcf86cd799439011",
      }));

      const result = await confirmPaidExtraHours(
        studentUserId,
        request._id.toString(),
        "gateway",
        now,
        gatewayCharge,
      );

      expect(gatewayCharge).toHaveBeenCalledWith({
        requestId: request._id.toString(),
        idempotencyKey: `extra-hours-${request._id.toString()}-1`,
        amount: 600,
        currency: "EGP",
      });
      expect(result).toMatchObject({
        requestId: request._id.toString(),
        paymentMethod: "gateway",
        paymentTransactionId: null,
        gatewayPaymentReference: "sandbox_507f1f77bcf86cd799439011",
        amount: 600,
        paidAt: now.toISOString(),
        resultingBalance: null,
        activatedCourses: ["CSEN 502"],
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toBeNull();
      expect(await WalletTransaction.countDocuments({ userId: studentUserId })).toBe(0);
      expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
        status: "paid",
        paymentMethod: "gateway",
        paymentTransactionId: null,
        gatewayPaymentReference: "sandbox_507f1f77bcf86cd799439011",
        activatedAt: now,
        activeCourseCodes: ["CSEN 502"],
      });
    });

    it("does not activate hours when the sandbox gateway declines payment", async () => {
      const studentUserId = "student-req91-gateway-declined";
      const request = await createApproved(studentUserId);

      await expect(
        confirmPaidExtraHours(studentUserId, request._id.toString(), "gateway", now, async () => ({
          status: "declined",
          message: "The sandbox gateway declined payment.",
        })),
      ).rejects.toMatchObject({
        status: 502,
        message: "The sandbox gateway declined payment.",
      });
      expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
        status: "awaiting-payment-choice",
        paymentMethod: null,
        gatewayPaymentReference: null,
        gatewayPaymentStatus: "failed",
        gatewayPaymentAttempts: 1,
        activatedAt: null,
        activeCourseCodes: [],
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toBeNull();
      expect(await WalletTransaction.countDocuments({ userId: studentUserId })).toBe(0);
    });

    it.each([
      {
        status: "cancelled" as const,
        message: "The gateway checkout was cancelled.",
        userId: "student-req93-gateway-cancelled",
      },
      {
        status: "declined" as const,
        message: "The sandbox gateway declined payment.",
        userId: "student-req93-gateway-failed",
      },
    ])(
      "retries a $status gateway attempt and activates only after approval",
      async ({ status, message, userId }) => {
        const studentUserId = userId;
        const request = await createApproved(studentUserId);
        const approvedReference = `sandbox_retry_${status}`;
        const gatewayCharge = vi
          .fn()
          .mockResolvedValueOnce({ status, message })
          .mockResolvedValueOnce({
            status: "approved" as const,
            reference: approvedReference,
          });

        await expect(
          confirmPaidExtraHours(
            studentUserId,
            request._id.toString(),
            "gateway",
            now,
            gatewayCharge,
          ),
        ).rejects.toMatchObject({ status: 502, message });
        expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
          status: "awaiting-payment-choice",
          gatewayPaymentStatus: status === "cancelled" ? "cancelled" : "failed",
          gatewayPaymentAttempts: 1,
          activatedAt: null,
          activeCourseCodes: [],
        });

        const result = await confirmPaidExtraHours(
          studentUserId,
          request._id.toString(),
          "gateway",
          now,
          gatewayCharge,
        );
        expect(gatewayCharge.mock.calls.map(([charge]) => charge.idempotencyKey)).toEqual([
          `extra-hours-${request._id.toString()}-1`,
          `extra-hours-${request._id.toString()}-2`,
        ]);
        expect(result.gatewayPaymentReference).toBe(approvedReference);
        expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
          status: "paid",
          gatewayPaymentStatus: null,
          gatewayPaymentAttempts: 2,
          activatedAt: now,
          activeCourseCodes: ["CSEN 502"],
        });
        expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toBeNull();
        expect(await WalletTransaction.countDocuments({ userId: studentUserId })).toBe(0);
      },
    );

    it("does not expose or debit a request belonging to a different student", async () => {
      await seedWallet("student-req90-owner", 1000);
      await seedWallet("student-req90-other", 1000);
      const request = await createApproved("student-req90-owner");

      await expect(
        confirmPaidExtraHours("student-req90-other", request._id.toString(), "wallet", now),
      ).rejects.toMatchObject({ status: 404 });
      expect(await WalletAccount.findOne({ userId: "student-req90-other" }).lean()).toMatchObject({
        balance: 1000,
      });
      expect(await ExtraHoursRequest.findById(request._id).lean()).toMatchObject({
        status: "awaiting-payment-choice",
      });
    });

    it("allows one confirmation when the same request is paid concurrently", async () => {
      const studentUserId = "student-req90-race-same";
      await seedWallet(studentUserId, 1000);
      const request = await createApproved(studentUserId, 600);

      const outcomes = await Promise.allSettled([
        confirmPaidExtraHours(studentUserId, request._id.toString(), "wallet", now),
        confirmPaidExtraHours(studentUserId, request._id.toString(), "wallet", now),
      ]);

      expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
      expect(outcomes.filter((outcome) => outcome.status === "rejected")).toHaveLength(1);
      expect(outcomes.find((outcome) => outcome.status === "rejected")).toMatchObject({
        reason: { status: 409 },
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toMatchObject({
        balance: 400,
      });
      expect(
        await WalletTransaction.countDocuments({ userId: studentUserId, type: "payment-debit" }),
      ).toBe(1);
      expect(await ExtraHoursRequest.countDocuments({ _id: request._id, status: "paid" })).toBe(1);
    });

    it("serializes separate request payments against the same wallet balance", async () => {
      const studentUserId = "student-req90-race-wallet";
      await seedWallet(studentUserId, 1000);
      const requests = await Promise.all([
        createApproved(studentUserId, 700),
        createApproved(studentUserId, 700),
      ]);

      const outcomes = await Promise.allSettled(
        requests.map((request) =>
          confirmPaidExtraHours(studentUserId, request._id.toString(), "wallet", now),
        ),
      );

      expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
      expect(outcomes.filter((outcome) => outcome.status === "rejected")).toHaveLength(1);
      expect(outcomes.find((outcome) => outcome.status === "rejected")).toMatchObject({
        reason: { status: 409 },
      });
      expect(await WalletAccount.findOne({ userId: studentUserId }).lean()).toMatchObject({
        balance: 300,
      });
      expect(
        await WalletTransaction.countDocuments({ userId: studentUserId, type: "payment-debit" }),
      ).toBe(1);
      expect(await ExtraHoursRequest.countDocuments({ studentUserId, status: "paid" })).toBe(1);
      expect(
        await ExtraHoursRequest.countDocuments({
          studentUserId,
          status: "awaiting-payment-choice",
        }),
      ).toBe(1);
    });
  },
);
