import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

export const walletTransactionTypeSchema = z.enum(["refund-credit", "payment-debit"]);

export const walletTransactionSchema = z.object({
  id: z.string(),
  type: walletTransactionTypeSchema,
  amount: z.number().positive(),
  occurredAt: z.iso.datetime(),
  related: z.object({
    type: z.enum(["request", "payment"]),
    id: z.string(),
    label: z.string(),
  }),
  resultingBalance: z.number().nonnegative(),
});

export const walletSummarySchema = z.object({
  balance: z.number().nonnegative(),
  currency: z.literal("EGP"),
  transactions: z.array(walletTransactionSchema),
});
export type WalletSummary = z.infer<typeof walletSummarySchema>;

export function registerFinanceOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  registry.registerPath({
    method: "get",
    path: "/api/finance/wallet",
    summary: "Current advising student's wallet balance and transaction history",
    responses: {
      200: { description: "Own wallet ledger", content: json(walletSummarySchema) },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advising students can view their wallet" },
      500: { description: "Service unavailable" },
    },
  });
}
