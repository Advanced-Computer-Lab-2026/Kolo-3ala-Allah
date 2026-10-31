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

export const approvedExtraHoursRequestSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  courses: z.array(
    z.object({
      courseCode: z.string(),
      courseName: z.string(),
      creditHours: z.number().positive(),
      pricePerHour: z.number().nonnegative(),
      subtotal: z.number().nonnegative(),
    }),
  ),
  totalCost: z.number().nonnegative(),
  approvedAt: z.iso.datetime(),
  nextInstallment: z.object({ id: z.string(), dueAt: z.iso.datetime() }).nullable(),
});
export const approvedExtraHoursRequestsSchema = z.array(approvedExtraHoursRequestSchema);
export const deferredExtraHoursSchema = z.object({
  requestId: z.string(),
  chargeId: z.string(),
  installmentId: z.string(),
  installmentDueAt: z.iso.datetime(),
  amount: z.number().nonnegative(),
  confirmedAt: z.iso.datetime(),
  activatedCourses: z.array(z.string()),
});
export const deferExtraHoursParamsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });

export function registerFinanceOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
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
  registry.registerPath({
    method: "get",
    path: "/api/finance/extra-hours/approved",
    summary:
      "List the authenticated advising student's approved extra-hours requests awaiting settlement",
    responses: {
      200: {
        description: "Approved requests available for student settlement",
        content: json(approvedExtraHoursRequestsSchema),
      },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advising students may view approved extra-hours requests" },
      500: { description: "Service unavailable" },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/finance/extra-hours/{id}/defer",
    summary:
      "Confirm that an approved extra-hours amount will be added to the next university installment",
    request: { params: deferExtraHoursParamsSchema },
    responses: {
      200: {
        description: "Outstanding deferred charge created and approved courses activated",
        content: json(deferredExtraHoursSchema),
      },
      400: { description: "Invalid extra-hours request identifier", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advising students may confirm deferred payment", content: message },
      404: { description: "Approved request or next installment not found", content: message },
      409: { description: "Request is no longer awaiting settlement", content: message },
      500: { description: "Service unavailable" },
    },
  });
}
