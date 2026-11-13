import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getStudentDetails } from "../accounts/service.js";
import { createAdvisorFixture, createStudentFixture } from "../accounts/test-support.js";
import { extraCreditHoursService } from "./extra-credit-hours.js";
import {
  DeferredCharge,
  ExtraHoursRequest,
  UniversityInstallment,
  WalletTransaction,
} from "./model.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)(
  "REQ-86 extra-hours filter persistence",
  { timeout: 30000 },
  () => {
    const databaseName = `chronos_req86_test_${randomUUID().replaceAll("-", "")}`;
    let advisorA = "";
    let advisorB = "";
    let formerAdvisor = "";
    let unrelatedAdvisor = "";
    let studentUserId = "";
    let otherStudentUserId = "";
    let studentId = "";
    let otherStudentId = "";

    beforeAll(async () => {
      await mongoose.connect(process.env.MONGODB_TEST_URI!, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 5000,
      });
      await Promise.all([
        ExtraHoursRequest.init(),
        DeferredCharge.init(),
        UniversityInstallment.init(),
        WalletTransaction.init(),
      ]);
      advisorA = await createAdvisorFixture("REQ-86 Advisor A");
      advisorB = await createAdvisorFixture("REQ-86 Inactive Advisor", { active: false });
      formerAdvisor = await createAdvisorFixture("REQ-86 Former Advisor", { role: "coordinator" });
      unrelatedAdvisor = await createAdvisorFixture("REQ-86 Unrelated Advisor");
      studentUserId = await createStudentFixture({
        name: "REQ-86 Student",
        assignedAdvisorId: advisorA,
      });
      otherStudentUserId = await createStudentFixture({ name: "REQ-86 Other Student" });
      studentId = (await getStudentDetails(studentUserId))?.studentId ?? "";
      otherStudentId = (await getStudentDetails(otherStudentUserId))?.studentId ?? "";

      const [
        pending,
        awaiting,
        outstandingRequest,
        settledRequest,
        paidRequest,
        formerRequest,
        otherStudentRequest,
      ] = await ExtraHoursRequest.create([
        request(studentUserId, advisorA, "pending"),
        request(studentUserId, advisorA, "awaiting-payment-choice"),
        request(studentUserId, advisorA, "deferred"),
        request(studentUserId, advisorB, "deferred"),
        request(studentUserId, advisorA, "paid"),
        request(studentUserId, formerAdvisor, "pending"),
        request(otherStudentUserId, advisorA, "deferred"),
      ]);
      const outstanding = await DeferredCharge.create(
        charge(studentUserId, outstandingRequest!._id, "outstanding"),
      );
      const settled = await DeferredCharge.create(
        charge(studentUserId, settledRequest!._id, "settled"),
      );
      const otherCharge = await DeferredCharge.create(
        charge(otherStudentUserId, otherStudentRequest!._id, "outstanding"),
      );
      await ExtraHoursRequest.updateOne(
        { _id: outstandingRequest!._id },
        { deferredChargeId: outstanding._id },
      );
      await ExtraHoursRequest.updateOne(
        { _id: settledRequest!._id },
        { deferredChargeId: settled._id },
      );
      await ExtraHoursRequest.updateOne(
        { _id: otherStudentRequest!._id },
        { deferredChargeId: otherCharge._id },
      );
      const paidTransaction = await WalletTransaction.create({
        userId: studentUserId,
        type: "payment-debit",
        amount: 2400,
        occurredAt: new Date("2026-11-06T09:00:00.000Z"),
        related: {
          type: "request",
          id: paidRequest!._id.toString(),
          label: "Wallet payment for approved extra hours",
        },
        resultingBalance: 0,
      });
      await ExtraHoursRequest.updateOne(
        { _id: paidRequest!._id },
        { paymentTransactionId: paidTransaction._id },
      );
      void pending;
      void awaiting;
      void formerRequest;
      void unrelatedAdvisor;
    });

    afterAll(async () => {
      try {
        if (mongoose.connection.readyState === 1) {
          if (
            mongoose.connection.name !== databaseName ||
            !/^chronos_req86_test_[a-f\d]{32}$/.test(mongoose.connection.name)
          ) {
            throw new Error("Refusing to remove a non-test database.");
          }
          await mongoose.connection.dropDatabase();
        }
      } finally {
        await mongoose.disconnect();
      }
    });

    async function snapshot() {
      const [student, requests, charges, installments, wallet] = await Promise.all([
        getStudentDetails(studentUserId),
        ExtraHoursRequest.find().sort({ createdAt: 1, _id: 1 }).lean(),
        DeferredCharge.find().sort({ _id: 1 }).lean(),
        UniversityInstallment.find().lean(),
        WalletTransaction.find().lean(),
      ]);
      return {
        student,
        requests: requests.map((request) => ({
          studentUserId: request.studentUserId,
          advisorUserId: request.advisorUserId,
          status: request.status,
          totalCost: request.totalCost,
          deferredChargeId: request.deferredChargeId?.toString() ?? null,
        })),
        charges: charges.map((charge) => ({
          requestId: charge.requestId.toString(),
          status: charge.status,
          amount: charge.amount,
        })),
        installments,
        wallet,
      };
    }

    it("returns the intersection of the stored Advisor, decision, option, and charge status", async () => {
      expect(studentId).toMatch(/^\d{2}-\d{4,5}$/);
      const before = await snapshot();
      expect(before.requests).toHaveLength(7);
      expect(before.charges).toHaveLength(3);

      const all = await extraCreditHoursService.searchByStudentId(studentId);
      const byAdvisor = await extraCreditHoursService.searchByStudentId(studentId, {
        advisorId: advisorA,
      });
      const pending = await extraCreditHoursService.searchByStudentId(studentId, {
        decision: "pending",
      });
      const approved = await extraCreditHoursService.searchByStudentId(studentId, {
        decision: "approved",
      });
      const installment = await extraCreditHoursService.searchByStudentId(studentId, {
        settlementOption: "next-installment",
      });
      const payNow = await extraCreditHoursService.searchByStudentId(studentId, {
        settlementOption: "pay-now",
      });
      const historicalAdvisor = await extraCreditHoursService.searchByStudentId(studentId, {
        advisorId: advisorB,
      });
      const former = await extraCreditHoursService.searchByStudentId(studentId, {
        advisorId: formerAdvisor,
      });
      const requestingAdvisors = await extraCreditHoursService.listRequestingAdvisors(studentId);
      const outstanding = await extraCreditHoursService.searchByStudentId(studentId, {
        settlementStatus: "outstanding",
      });
      const settled = await extraCreditHoursService.searchByStudentId(studentId, {
        settlementStatus: "settled",
      });
      const combined = await extraCreditHoursService.searchByStudentId(studentId, {
        advisorId: advisorA,
        decision: "approved",
        settlementOption: "next-installment",
        settlementStatus: "outstanding",
      });
      const none = await extraCreditHoursService.searchByStudentId(studentId, {
        advisorId: advisorA,
        decision: "pending",
        settlementStatus: "settled",
      });

      expect(all).toHaveLength(6);
      expect(all.every((result) => result.student.studentId === studentId)).toBe(true);
      expect(byAdvisor.every((result) => result.advisor?.id === advisorA)).toBe(true);
      expect(byAdvisor.some((result) => result.advisor?.id === advisorB)).toBe(false);
      expect(pending.map((result) => result.decision)).toEqual(["pending", "pending"]);
      expect(pending.every((result) => result.settlementOption === null)).toBe(true);
      expect(approved.every((result) => result.decision === "approved")).toBe(true);
      expect(approved.some((result) => result.decision === "pending")).toBe(false);
      expect(
        all
          .filter((result) => result.status === "awaiting-payment-choice")
          .every((result) => result.settlementOption === null),
      ).toBe(true);
      expect(installment.every((result) => result.settlementOption === "next-installment")).toBe(
        true,
      );
      expect(installment.some((result) => result.status === "awaiting-payment-choice")).toBe(false);
      expect(installment.some((result) => result.advisor?.id === advisorB)).toBe(true);
      expect(payNow).toHaveLength(1);
      expect(payNow[0]).toMatchObject({
        status: "paid",
        settlementOption: "pay-now",
        settlementStatus: "settled",
      });
      expect(historicalAdvisor.map((result) => result.advisor?.id)).toEqual([advisorB]);
      expect(historicalAdvisor[0]?.advisor?.fullName).toBe("REQ-86 Inactive Advisor");
      expect(former.map((result) => result.advisor?.id)).toEqual([formerAdvisor]);
      expect(former[0]?.advisor?.fullName).toBe("REQ-86 Former Advisor");
      expect(requestingAdvisors.map((advisor) => advisor.id).sort()).toEqual(
        [advisorA, advisorB, formerAdvisor].sort(),
      );
      expect(requestingAdvisors.some((advisor) => advisor.id === unrelatedAdvisor)).toBe(false);
      expect(outstanding.map((result) => result.settlementStatus)).toEqual(["outstanding"]);
      expect(settled.map((result) => result.settlementStatus)).toEqual(["settled", "settled"]);
      expect(settled.some((result) => result.advisor?.id === advisorB)).toBe(true);
      expect(settled.some((result) => result.status === "paid")).toBe(true);
      expect(combined).toHaveLength(1);
      expect(combined[0]).toMatchObject({
        decision: "approved",
        settlementOption: "next-installment",
        settlementStatus: "outstanding",
        advisor: { id: advisorA },
        student: { studentId },
      });
      expect(none).toEqual([]);
      expect(otherStudentId).not.toBe(studentId);
      expect(await snapshot()).toEqual(before);
    });
  },
);

function request(
  studentUserId: string,
  advisorUserId: string,
  status: "pending" | "awaiting-payment-choice" | "deferred" | "paid",
) {
  return {
    studentUserId,
    advisorUserId,
    academicTermId: "term-86",
    status,
    courses: [
      {
        courseCode: status === "pending" ? "CSEN 401" : "MATH 301",
        courseName: "Course",
        creditHours: 3,
        classification: "new" as const,
        pricePerHour: 800,
        subtotal: 2400,
      },
    ],
    requestedHours: 3,
    totalCost: 2400,
    ...(status === "pending" ? {} : { approvedAt: new Date("2026-11-05T08:00:00.000Z") }),
  };
}

function charge(
  studentUserId: string,
  requestId: mongoose.Types.ObjectId,
  status: "outstanding" | "settled" | "cancelled",
) {
  return {
    studentUserId,
    requestId,
    installmentId: new mongoose.Types.ObjectId(),
    amount: 2400,
    status,
    confirmedAt: new Date("2026-11-06T08:00:00.000Z"),
  };
}
