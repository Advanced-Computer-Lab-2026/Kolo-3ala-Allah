import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import {
  DeferredCharge,
  ExtraHoursRequest,
  UniversityInstallment,
  WalletAccount,
  WalletTransaction,
} from "./model.js";
import { demoTermId } from "../terms/demo-terms.js";

export async function provisionDemoWallets(auth: Auth, mode: "create" | "delete") {
  if (mode === "create")
    await Promise.all([
      ExtraHoursRequest.init(),
      UniversityInstallment.init(),
      DeferredCharge.init(),
    ]);
  const demoUsers = await getTaggedDemoUsers(auth);
  for (const { fixture, user } of demoUsers) {
    if (fixture.role !== "advising-student") continue;

    if (mode === "delete") {
      await WalletTransaction.deleteMany({ userId: user.id, seedTag: demoSeedTag });
      await WalletAccount.deleteMany({ userId: user.id, seedTag: demoSeedTag });
      await DeferredCharge.deleteMany({ studentUserId: user.id, seedTag: demoSeedTag });
      await ExtraHoursRequest.deleteMany({ studentUserId: user.id, seedTag: demoSeedTag });
      await UniversityInstallment.deleteMany({ studentUserId: user.id, seedTag: demoSeedTag });
      continue;
    }

    const req91GatewayStudent = fixture.key === "advising-student-12";
    const startingCredit =
      fixture.key === "advising-student" ? 1750 : req91GatewayStudent ? 250 : 1200;
    const endingBalance =
      fixture.key === "advising-student" ? 1000 : req91GatewayStudent ? 250 : 450;
    const accountExists = await WalletAccount.exists({ userId: user.id });
    const transactions = req91GatewayStudent
      ? ([
          {
            userId: user.id,
            seedTag: demoSeedTag,
            type: "refund-credit",
            amount: startingCredit,
            occurredAt: new Date("2026-11-07T08:30:00.000Z"),
            related: {
              type: "payment",
              id: "REQ91-GATEWAY-WALLET-CREDIT",
              label: "Refund credit",
            },
            resultingBalance: startingCredit,
          },
        ] as const)
      : ([
          {
            userId: user.id,
            seedTag: demoSeedTag,
            type: "refund-credit",
            amount: startingCredit,
            occurredAt: new Date("2026-09-29T08:30:00.000Z"),
            related: {
              type: "request",
              id: `REQ-EH-${fixture.key.toUpperCase()}`,
              label: "Cancelled extra-hours request refund",
            },
            resultingBalance: startingCredit,
          },
          {
            userId: user.id,
            seedTag: demoSeedTag,
            type: "payment-debit",
            amount: 750,
            occurredAt: new Date("2026-10-02T11:15:00.000Z"),
            related: {
              type: "payment",
              id: `PAY-${fixture.key.toUpperCase()}`,
              label: "Wallet payment for approved extra hours",
            },
            resultingBalance: endingBalance,
          },
        ] as const);
    for (const transaction of transactions) {
      await WalletTransaction.updateOne(
        {
          userId: user.id,
          seedTag: demoSeedTag,
          type: transaction.type,
        },
        accountExists ? { $setOnInsert: transaction } : { $set: transaction },
        { upsert: true, runValidators: true },
      );
    }
    await WalletAccount.updateOne(
      { userId: user.id },
      {
        $setOnInsert: {
          userId: user.id,
          seedTag: demoSeedTag,
          balance: endingBalance,
        },
      },
      { upsert: true, runValidators: true },
    );

    if (fixture.key === "advising-student") {
      const installments = [
        { demoKey: "next", dueAt: new Date("2026-12-15T00:00:00.000Z") },
        { demoKey: "following", dueAt: new Date("2027-03-15T00:00:00.000Z") },
      ];
      for (const installment of installments) {
        await UniversityInstallment.updateOne(
          { studentUserId: user.id, seedTag: demoSeedTag, demoKey: installment.demoKey },
          { $setOnInsert: { ...installment, studentUserId: user.id, seedTag: demoSeedTag } },
          { upsert: true, runValidators: true },
        );
      }
      await ExtraHoursRequest.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "approved-deferred-choice" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "approved-deferred-choice",
            academicTermId: demoTermId,
            status: "awaiting-payment-choice",
            courses: [
              {
                courseCode: "CSEN 501",
                courseName: "Data Base I",
                creditHours: 6,
                pricePerHour: 100,
                subtotal: 600,
              },
              {
                courseCode: "MATH 501",
                courseName: "Mathematics V (Discrete Math)",
                creditHours: 4,
                pricePerHour: 100,
                subtotal: 400,
              },
            ],
            totalCost: 1000,
            approvedAt: new Date("2026-10-30T10:00:00.000Z"),
          },
        },
        { upsert: true, runValidators: true },
      );
      await ExtraHoursRequest.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "approved-stripe-retry" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "approved-stripe-retry",
            academicTermId: demoTermId,
            status: "awaiting-payment-choice",
            courses: [
              {
                courseCode: "CSEN 503",
                courseName: "Operating Systems",
                creditHours: 6,
                pricePerHour: 100,
                subtotal: 600,
              },
            ],
            totalCost: 600,
            approvedAt: new Date("2026-11-06T11:00:00.000Z"),
            gatewayPaymentStatus: "cancelled",
            gatewayPaymentAttempts: 1,
          },
        },
        { upsert: true, runValidators: true },
      );
      await ExtraHoursRequest.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "approved-installment-choice" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "approved-installment-choice",
            academicTermId: demoTermId,
            status: "awaiting-payment-choice",
            courses: [
              {
                courseCode: "MATH 502",
                courseName: "Probability and Statistics",
                creditHours: 4,
                pricePerHour: 100,
                subtotal: 400,
              },
            ],
            totalCost: 400,
            approvedAt: new Date("2026-11-06T12:00:00.000Z"),
          },
        },
        { upsert: true, runValidators: true },
      );

      const paidTransaction = await WalletTransaction.findOne({
        userId: user.id,
        seedTag: demoSeedTag,
        type: "payment-debit",
      }).lean();
      if (!paidTransaction)
        throw new Error("REQ-97 demo paid request requires its linked wallet transaction.");
      const paidRequest = await ExtraHoursRequest.findOneAndUpdate(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "history-paid" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "history-paid",
            academicTermId: demoTermId,
            status: "paid",
            courses: [
              {
                courseCode: "CSEN 502",
                courseName: "Theory of Computation",
                creditHours: 5,
                pricePerHour: 150,
                subtotal: 750,
              },
            ],
            totalCost: 750,
            approvedAt: new Date("2026-09-30T09:00:00.000Z"),
            activatedAt: new Date("2026-10-02T11:15:00.000Z"),
            activatedCreditHours: 5,
            activeCourseCodes: ["CSEN 502"],
            paymentMethod: "wallet",
            paymentTransactionId: paidTransaction._id,
            createdAt: new Date("2026-09-29T09:00:00.000Z"),
          },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
      if (!paidRequest) throw new Error("REQ-97 paid demo request was not created.");
      await WalletTransaction.updateOne(
        { _id: paidTransaction._id, userId: user.id, seedTag: demoSeedTag },
        {
          $set: {
            "related.type": "request",
            "related.id": paidRequest._id.toString(),
          },
        },
      );
      const nextInstallment = await UniversityInstallment.findOne({
        studentUserId: user.id,
        seedTag: demoSeedTag,
        demoKey: "next",
      }).lean();
      if (!nextInstallment)
        throw new Error("REQ-97 deferred demo request requires an upcoming installment.");

      const deferredRequest = await ExtraHoursRequest.findOneAndUpdate(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "history-deferred" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "history-deferred",
            academicTermId: demoTermId,
            status: "deferred",
            courses: [
              {
                courseCode: "MATH 501",
                courseName: "Mathematics V (Discrete Math)",
                creditHours: 6,
                pricePerHour: 100,
                subtotal: 600,
              },
            ],
            totalCost: 600,
            approvedAt: new Date("2026-10-04T09:00:00.000Z"),
            activatedAt: new Date("2026-10-05T09:00:00.000Z"),
            activatedCreditHours: 6,
            activeCourseCodes: ["MATH 501"],
            createdAt: new Date("2026-10-03T09:00:00.000Z"),
          },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
      if (!deferredRequest) throw new Error("REQ-97 deferred demo request was not created.");
      await DeferredCharge.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, requestId: deferredRequest._id },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            requestId: deferredRequest._id,
            installmentId: nextInstallment._id,
            amount: deferredRequest.totalCost,
            status: "outstanding",
            confirmedAt: new Date("2026-10-05T09:00:00.000Z"),
          },
        },
        { upsert: true, runValidators: true },
      );
      const deferredCharge = await DeferredCharge.findOne({
        studentUserId: user.id,
        seedTag: demoSeedTag,
        requestId: deferredRequest._id,
      }).lean();
      if (!deferredCharge) throw new Error("REQ-97 deferred demo charge was not found.");
      await ExtraHoursRequest.updateOne(
        { _id: deferredRequest._id, studentUserId: user.id },
        { $set: { deferredChargeId: deferredCharge._id } },
      );
    }

    if (req91GatewayStudent) {
      await UniversityInstallment.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "req91-next" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "req91-next",
            dueAt: new Date("2026-12-15T00:00:00.000Z"),
            status: "upcoming",
          },
        },
        { upsert: true, runValidators: true },
      );
      await ExtraHoursRequest.updateOne(
        { studentUserId: user.id, seedTag: demoSeedTag, demoKey: "req91-gateway-choice" },
        {
          $setOnInsert: {
            studentUserId: user.id,
            seedTag: demoSeedTag,
            demoKey: "req91-gateway-choice",
            academicTermId: demoTermId,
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
            totalCost: 600,
            approvedAt: new Date("2026-11-06T10:00:00.000Z"),
            gatewayPaymentStatus: "cancelled",
            gatewayPaymentAttempts: 1,
          },
        },
        { upsert: true, runValidators: true },
      );
      await ExtraHoursRequest.updateOne(
        {
          studentUserId: user.id,
          seedTag: demoSeedTag,
          demoKey: "req91-gateway-choice",
          gatewayPaymentAttempts: { $exists: false },
          gatewayPaymentStatus: null,
        },
        { $set: { gatewayPaymentStatus: "cancelled", gatewayPaymentAttempts: 1 } },
        { runValidators: true },
      );
    }
  }
}
