import type { WalletSummary } from "./contract.js";
import { WalletTransaction } from "./model.js";
import mongoose, { Types } from "mongoose";
import { DeferredCharge, ExtraHoursRequest, UniversityInstallment } from "./model.js";
import type { approvedExtraHoursRequestSchema, deferredExtraHoursSchema } from "./contract.js";
import type { z } from "zod";

export class ExtraHoursSettlementError extends Error {
  constructor(
    public readonly status: 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

function isDuplicateKeyError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function getOwnWallet(userId: string): Promise<WalletSummary> {
  const transactions = await WalletTransaction.find({ userId })
    .sort({ occurredAt: -1, _id: -1 })
    .lean();

  return {
    balance: transactions[0]?.resultingBalance ?? 0,
    currency: "EGP",
    transactions: transactions.map((transaction) => ({
      id: transaction._id.toString(),
      type: transaction.type,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt.toISOString(),
      related: transaction.related,
      resultingBalance: transaction.resultingBalance,
    })),
  };
}

export async function getApprovedExtraHours(
  userId: string,
  now = new Date(),
): Promise<z.infer<typeof approvedExtraHoursRequestSchema>[]> {
  const [requests, installment] = await Promise.all([
    ExtraHoursRequest.find({ studentUserId: userId, status: "awaiting-payment-choice" })
      .sort({ approvedAt: 1, _id: 1 })
      .lean(),
    UniversityInstallment.findOne({
      studentUserId: userId,
      status: "upcoming",
      dueAt: { $gte: now },
    })
      .sort({ dueAt: 1, _id: 1 })
      .lean(),
  ]);
  return requests.map((request) => ({
    id: request._id.toString(),
    academicTermId: request.academicTermId,
    courses: request.courses.map((course) => ({ ...course })),
    totalCost: request.totalCost,
    approvedAt: (request.approvedAt as Date).toISOString(),
    nextInstallment: installment
      ? { id: installment._id.toString(), dueAt: installment.dueAt.toISOString() }
      : null,
  }));
}

export async function confirmDeferredExtraHours(
  userId: string,
  requestId: string,
  now = new Date(),
): Promise<z.infer<typeof deferredExtraHoursSchema>> {
  if (!Types.ObjectId.isValid(requestId))
    throw new ExtraHoursSettlementError(404, "Approved extra-hours request not found.");
  try {
    return await mongoose.connection.transaction(async (session) => {
      const request = await ExtraHoursRequest.findOne({
        _id: requestId,
        studentUserId: userId,
        status: "awaiting-payment-choice",
      }).session(session);
      if (!request) {
        const exists = await ExtraHoursRequest.exists({
          _id: requestId,
          studentUserId: userId,
        }).session(session);
        throw new ExtraHoursSettlementError(
          exists ? 409 : 404,
          exists
            ? "This request is no longer awaiting settlement."
            : "Approved extra-hours request not found.",
        );
      }
      const installment = await UniversityInstallment.findOne({
        studentUserId: userId,
        status: "upcoming",
        dueAt: { $gte: now },
      })
        .sort({ dueAt: 1, _id: 1 })
        .session(session);
      if (!installment)
        throw new ExtraHoursSettlementError(404, "No upcoming university installment was found.");
      const confirmedAt = now;
      const [charge] = await DeferredCharge.create(
        [
          {
            studentUserId: userId,
            seedTag: request.seedTag ?? null,
            requestId: request._id,
            installmentId: installment._id,
            amount: request.totalCost,
            status: "outstanding",
            confirmedAt,
          },
        ],
        { session },
      );
      if (!charge) throw new Error("Deferred charge was not created.");
      const updated = await ExtraHoursRequest.updateOne(
        { _id: request._id, studentUserId: userId, status: "awaiting-payment-choice" },
        {
          $set: {
            status: "deferred",
            activatedAt: confirmedAt,
            activatedCreditHours: request.courses.reduce(
              (total, course) => total + course.creditHours,
              0,
            ),
            activeCourseCodes: request.courses.map((course) => course.courseCode),
            deferredChargeId: charge._id,
          },
        },
        { session },
      );
      if (updated.modifiedCount !== 1)
        throw new ExtraHoursSettlementError(409, "This request is no longer awaiting settlement.");
      return {
        requestId: request._id.toString(),
        chargeId: charge._id.toString(),
        installmentId: installment._id.toString(),
        installmentDueAt: installment.dueAt.toISOString(),
        amount: request.totalCost,
        confirmedAt: confirmedAt.toISOString(),
        activatedCourses: request.courses.map((course) => course.courseCode),
      };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const stillAwaitingChoice = await ExtraHoursRequest.exists({
        _id: requestId,
        studentUserId: userId,
        status: "awaiting-payment-choice",
      });
      if (!stillAwaitingChoice)
        throw new ExtraHoursSettlementError(409, "This request is no longer awaiting settlement.");
    }
    throw error;
  }
}
