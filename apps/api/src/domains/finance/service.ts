import type { WalletSummary } from "./contract.js";
import mongoose, { Types } from "mongoose";
import {
  DeferredCharge,
  ExtraHoursRequest,
  UniversityInstallment,
  WalletAccount,
  WalletTransaction,
} from "./model.js";
import type {
  approvedExtraHoursRequestSchema,
  deferredExtraHoursSchema,
  myExtraHoursHistorySchema,
  paidExtraHoursSchema,
} from "./contract.js";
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

async function ensureWalletAccount(userId: string) {
  if (await WalletAccount.exists({ userId })) return;
  const latest = await WalletTransaction.findOne({ userId })
    .sort({ occurredAt: -1, _id: -1 })
    .lean();
  try {
    await WalletAccount.updateOne(
      { userId },
      {
        $setOnInsert: {
          userId,
          seedTag: latest?.seedTag ?? null,
          balance: latest?.resultingBalance ?? 0,
        },
      },
      { upsert: true, runValidators: true },
    );
  } catch (error) {
    if (!isDuplicateKeyError(error) || !(await WalletAccount.exists({ userId }))) throw error;
  }
}

export async function getOwnWallet(userId: string): Promise<WalletSummary> {
  const [transactions, walletAccount] = await Promise.all([
    WalletTransaction.find({ userId }).sort({ occurredAt: -1, _id: -1 }).lean(),
    WalletAccount.findOne({ userId }).select("balance").lean(),
  ]);

  return {
    balance: walletAccount?.balance ?? transactions[0]?.resultingBalance ?? 0,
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

export async function getOwnExtraHoursHistory(
  userId: string,
): Promise<z.infer<typeof myExtraHoursHistorySchema>> {
  const requests = await ExtraHoursRequest.find({ studentUserId: userId })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  const deferredChargeIds = requests.flatMap((request) =>
    request.deferredChargeId ? [request.deferredChargeId] : [],
  );
  const charges =
    deferredChargeIds.length === 0
      ? []
      : await DeferredCharge.find({ studentUserId: userId, _id: { $in: deferredChargeIds } })
          .select("status")
          .lean();
  const statusByChargeId = new Map(charges.map((charge) => [charge._id.toString(), charge.status]));

  return requests.map((request) => {
    const status = request.status as z.infer<typeof myExtraHoursHistorySchema>[number]["status"];
    const settlementStatus =
      status === "paid"
        ? "settled"
        : request.deferredChargeId
          ? (statusByChargeId.get(request.deferredChargeId.toString()) ?? null)
          : null;
    return {
      id: request._id.toString(),
      academicTermId: request.academicTermId,
      status,
      settlementOption:
        status === "paid" ? "pay-now" : status === "deferred" ? "next-installment" : null,
      settlementStatus:
        settlementStatus === "outstanding" ||
        settlementStatus === "settled" ||
        settlementStatus === "cancelled"
          ? settlementStatus
          : null,
      courses: request.courses.map((course) => ({
        courseCode: course.courseCode,
        courseName: course.courseName,
        creditHours: course.creditHours,
        pricePerHour: course.pricePerHour,
        subtotal: course.subtotal,
      })),
      totalCost: request.totalCost,
      approvedAt: request.approvedAt ? request.approvedAt.toISOString() : null,
      submittedAt: (request.createdAt ?? new Date(0)).toISOString(),
    };
  });
}

export async function confirmPaidExtraHours(
  userId: string,
  requestId: string,
  now = new Date(),
): Promise<z.infer<typeof paidExtraHoursSchema>> {
  if (!Types.ObjectId.isValid(requestId))
    throw new ExtraHoursSettlementError(404, "Approved extra-hours request not found.");
  const eligible = await ExtraHoursRequest.exists({
    _id: requestId,
    studentUserId: userId,
    status: "awaiting-payment-choice",
  });
  if (!eligible) {
    const exists = await ExtraHoursRequest.exists({ _id: requestId, studentUserId: userId });
    throw new ExtraHoursSettlementError(
      exists ? 409 : 404,
      exists
        ? "This request is no longer awaiting settlement."
        : "Approved extra-hours request not found.",
    );
  }
  await ensureWalletAccount(userId);
  try {
    return await mongoose.connection.transaction(async (session) => {
      const request = await ExtraHoursRequest.findOne({
        _id: requestId,
        studentUserId: userId,
        status: "awaiting-payment-choice",
      }).session(session);
      if (!request)
        throw new ExtraHoursSettlementError(409, "This request is no longer awaiting settlement.");

      const wallet = await WalletAccount.findOneAndUpdate(
        { userId, balance: { $gte: request.totalCost } },
        { $inc: { balance: -request.totalCost } },
        { returnDocument: "after", session, runValidators: true },
      );
      if (!wallet)
        throw new ExtraHoursSettlementError(
          409,
          "Your wallet balance is not enough to pay this request.",
        );

      const [payment] = await WalletTransaction.create(
        [
          {
            userId,
            seedTag: request.seedTag ?? null,
            type: "payment-debit",
            amount: request.totalCost,
            occurredAt: now,
            related: {
              type: "request",
              id: request._id.toString(),
              label: "Wallet payment for approved extra hours",
            },
            resultingBalance: wallet.balance,
          },
        ],
        { session },
      );
      if (!payment) throw new Error("Wallet payment transaction was not created.");

      const updated = await ExtraHoursRequest.updateOne(
        { _id: request._id, studentUserId: userId, status: "awaiting-payment-choice" },
        {
          $set: {
            status: "paid",
            activatedAt: now,
            activatedCreditHours: request.courses.reduce(
              (total, course) => total + course.creditHours,
              0,
            ),
            activeCourseCodes: request.courses.map((course) => course.courseCode),
            paymentTransactionId: payment._id,
          },
        },
        { session },
      );
      if (updated.modifiedCount !== 1)
        throw new ExtraHoursSettlementError(409, "This request is no longer awaiting settlement.");
      return {
        requestId: request._id.toString(),
        paymentTransactionId: payment._id.toString(),
        amount: request.totalCost,
        paidAt: now.toISOString(),
        resultingBalance: wallet.balance,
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
    courses: request.courses.map((course) => ({
      courseCode: course.courseCode,
      courseName: course.courseName,
      creditHours: course.creditHours,
      pricePerHour: course.pricePerHour,
      subtotal: course.subtotal,
    })),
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
