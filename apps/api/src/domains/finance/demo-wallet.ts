import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { WalletTransaction } from "./model.js";

export async function provisionDemoWallets(auth: Auth, mode: "create" | "delete") {
  const demoUsers = await getTaggedDemoUsers(auth);
  for (const { fixture, user } of demoUsers) {
    if (fixture.role !== "advising-student") continue;

    if (mode === "delete") {
      await WalletTransaction.deleteMany({ userId: user.id, seedTag: demoSeedTag });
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
  }
}
