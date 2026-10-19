import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { DeferredCharge, ExtraHoursRequest, WalletTransaction } from "./model.js";

export async function provisionDemoWallets(auth: Auth, mode: "create" | "delete") {
  const demoUsers = await getTaggedDemoUsers(auth);
  for (const { fixture, user } of demoUsers) {
    if (fixture.role !== "advising-student") continue;

    if (mode === "delete") {
      await WalletTransaction.deleteMany({ userId: user.id, seedTag: demoSeedTag });
      await ExtraHoursRequest.deleteMany({ studentUserId: user.id, seedTag: demoSeedTag });
      await DeferredCharge.deleteMany({ studentUserId: user.id, seedTag: demoSeedTag });
      continue;
    }

    const transactions = [
      {
        userId: user.id,
        seedTag: demoSeedTag,
        type: "refund-credit",
        amount: 1200,
        occurredAt: new Date("2026-09-29T08:30:00.000Z"),
        related: {
          type: "request",
          id: `REQ-EH-${fixture.key.toUpperCase()}`,
          label: "Cancelled extra-hours request refund",
        },
        resultingBalance: 1200,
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
        resultingBalance: 450,
      },
    ] as const;
    for (const transaction of transactions) {
      await WalletTransaction.updateOne(
        {
          userId: user.id,
          seedTag: demoSeedTag,
          "related.id": transaction.related.id,
        },
        { $setOnInsert: transaction },
        { upsert: true, runValidators: true },
      );
    }

    if (fixture.key === "advising-student") {
      await ExtraHoursRequest.updateOne(
        {
          studentUserId: user.id,
          seedTag: demoSeedTag,
        },
        {
          $setOnInsert: {
            studentUserId: user.id,
            studentId: "64-10002",
            academicTermId: "winter-2026",
            requestedHours: 3,
            courses: [
              {
                courseCode: "CSEN 602",
                courseName: "Advanced Software Engineering",
                creditHours: 3,
                courseType: "repeated",
                pricePerHour: 1000,
                subtotal: 3000,
              },
            ],
            totalCost: 3000,
            coordinatorDecision: "approved",
            coordinatorNote: "Approved based on graduation requirements.",
            status: "Awaiting Payment Choice",
            settlementOption: "none",
            settlementStatus: "unsettled",
            seedTag: demoSeedTag,
          },
        },
        { upsert: true, runValidators: true },
      );
    }

    if (fixture.key === "advising-student-2") {
      const existingReq = await ExtraHoursRequest.findOne({
        studentUserId: user.id,
        seedTag: demoSeedTag,
      });
      if (!existingReq) {
        const req = await ExtraHoursRequest.create({
          studentUserId: user.id,
          studentId: "64-10003",
          academicTermId: "winter-2026",
          requestedHours: 3,
          courses: [
            {
              courseCode: "DMET 502",
              courseName: "Computer Animation",
              creditHours: 3,
              courseType: "new",
              pricePerHour: 800,
              subtotal: 2400,
            },
          ],
          totalCost: 2400,
          coordinatorDecision: "approved",
          coordinatorNote: "Approved.",
          status: "Deferred to Next Installment",
          settlementOption: "deferred-installment",
          settlementStatus: "deferred",
          confirmedAt: new Date("2026-10-05T10:00:00.000Z"),
          activatedAt: new Date("2026-10-05T10:00:00.000Z"),
          seedTag: demoSeedTag,
        });

        const defCharge = await DeferredCharge.create({
          studentUserId: user.id,
          studentId: "64-10003",
          extraHoursRequestId: req._id,
          reference: "DEF-2026-MARIAM-01",
          academicTermId: "winter-2026",
          installmentName: "Next University Installment (Winter 2026)",
          amount: 2400,
          currency: "EGP",
          status: "outstanding",
          confirmedAt: new Date("2026-10-05T10:00:00.000Z"),
          seedTag: demoSeedTag,
        });

        req.deferredChargeId = defCharge._id;
        await req.save();
      }
    }
  }
}
