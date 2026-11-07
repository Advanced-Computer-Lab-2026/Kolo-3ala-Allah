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

    const startingCredit = fixture.key === "advising-student" ? 1750 : 1200;
    const endingBalance = fixture.key === "advising-student" ? 1000 : 450;
    const accountExists = await WalletAccount.exists({ userId: user.id });
    const transactions = [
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
    ] as const;
    for (const transaction of transactions) {
      await WalletTransaction.updateOne(
        {
          userId: user.id,
          seedTag: demoSeedTag,
          "related.id": transaction.related.id,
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
      await Promise.all([
        ExtraHoursRequest.init(),
        UniversityInstallment.init(),
        DeferredCharge.init(),
      ]);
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
    }
  }
}
