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

export const extraHoursCourseSchema = z.object({
  courseCode: z.string(),
  courseName: z.string().optional(),
  creditHours: z.number().int().positive(),
  courseType: z.enum(["repeated", "new"]),
  pricePerHour: z.number().nonnegative(),
  subtotal: z.number().nonnegative(),
});
export type ExtraHoursCourse = z.infer<typeof extraHoursCourseSchema>;

export const extraHoursStatusSchema = z.enum([
  "Pending Approval",
  "Awaiting Payment Choice",
  "Deferred to Next Installment",
  "Paid",
  "Failed",
  "Cancelled",
  "Refunded",
]);
export type ExtraHoursStatus = z.infer<typeof extraHoursStatusSchema>;

export const settlementOptionSchema = z.enum(["none", "deferred-installment", "wallet", "gateway"]);
export type SettlementOption = z.infer<typeof settlementOptionSchema>;

export const settlementStatusSchema = z.enum([
  "unsettled",
  "deferred",
  "paid",
  "cancelled",
  "refunded",
]);
export type SettlementStatus = z.infer<typeof settlementStatusSchema>;

export const extraHoursRequestSchema = z.object({
  id: z.string(),
  studentUserId: z.string(),
  studentId: z.string(),
  academicTermId: z.string(),
  requestingAdvisorId: z.string().nullable(),
  requestedHours: z.number().int().positive(),
  courses: z.array(extraHoursCourseSchema),
  totalCost: z.number().nonnegative(),
  coordinatorDecision: z.enum(["pending", "approved", "rejected"]),
  coordinatorNote: z.string(),
  status: extraHoursStatusSchema,
  settlementOption: settlementOptionSchema,
  settlementStatus: settlementStatusSchema,
  deferredChargeId: z.string().nullable(),
  activatedAt: z.iso.datetime().nullable(),
  confirmedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ExtraHoursRequestView = z.infer<typeof extraHoursRequestSchema>;

export const deferredChargeStatusSchema = z.enum(["outstanding", "paid", "cancelled"]);
export type DeferredChargeStatus = z.infer<typeof deferredChargeStatusSchema>;

export const deferredChargeSchema = z.object({
  id: z.string(),
  studentUserId: z.string(),
  studentId: z.string(),
  extraHoursRequestId: z.string(),
  reference: z.string(),
  academicTermId: z.string(),
  installmentName: z.string(),
  amount: z.number().nonnegative(),
  currency: z.literal("EGP"),
  status: deferredChargeStatusSchema,
  confirmedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
});
export type DeferredChargeView = z.infer<typeof deferredChargeSchema>;

export const confirmInstallmentResponseSchema = z.object({
  message: z.string(),
  request: extraHoursRequestSchema,
  deferredCharge: deferredChargeSchema,
});
export type ConfirmInstallmentResponse = z.infer<typeof confirmInstallmentResponseSchema>;

export const extraHoursRequestIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid request identifier."),
});

export function registerFinanceOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const message = json(z.object({ message: z.string() }));
  const errors = {
    400: { description: "Invalid request parameters", content: message },
    401: { description: "Unauthenticated or inactive account" },
    403: { description: "Only advising students can access this feature", content: message },
    404: { description: "Record not found", content: message },
    409: { description: "Conflict or invalid state transition", content: message },
    500: { description: "Service unavailable" },
  };

  registry.registerPath({
    method: "get",
    path: "/api/finance/wallet",
    summary: "Current advising student's wallet balance and transaction history",
    responses: {
      200: { description: "Own wallet ledger", content: json(walletSummarySchema) },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advising students can view their wallet", content: message },
      500: { description: "Service unavailable" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/finance/extra-hours/requests",
    summary:
      "View approved extra-hours requests and settlement choices for authenticated advising student",
    responses: {
      200: {
        description:
          "List of extra-hours requests with courses, hours, itemized cost and settlement status",
        content: json(z.array(extraHoursRequestSchema)),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/finance/extra-hours/requests/{id}",
    summary: "View details of a specific extra-hours request",
    request: { params: extraHoursRequestIdParamSchema },
    responses: {
      200: {
        description: "Extra-hours request details",
        content: json(extraHoursRequestSchema),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/finance/extra-hours/requests/{id}/confirm-installment",
    summary:
      "Confirm that approved extra-hours amount will be added to next university installment",
    request: { params: extraHoursRequestIdParamSchema },
    responses: {
      200: {
        description:
          "Confirmation created outstanding deferred charge and activated approved hours and courses",
        content: json(confirmInstallmentResponseSchema),
      },
      ...errors,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/finance/deferred-charges",
    summary: "View authenticated advising student's next-installment deferred charges",
    responses: {
      200: {
        description: "List of deferred charges with references, installments, amounts and statuses",
        content: json(z.array(deferredChargeSchema)),
      },
      ...errors,
    },
  });
}
