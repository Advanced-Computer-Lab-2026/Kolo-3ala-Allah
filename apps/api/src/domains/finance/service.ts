import type { WalletSummary } from "./contract.js";
import { WalletTransaction } from "./model.js";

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
