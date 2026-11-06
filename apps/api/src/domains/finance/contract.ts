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

export const extraCreditCourseQuoteSchema = z.object({
  courseCode: z.string(),
  courseName: z.string(),
  creditHours: z.number().int().positive(),
  classification: z.enum(["repeated", "new"]),
  pricePerHour: z.number().int().nonnegative(),
  subtotal: z.number().int().nonnegative(),
});

export const extraCreditHoursContextSchema = z.object({
  studentId: z.string(),
  academicStanding: z.enum(["good-academic-standing", "probation"]).nullable(),
  currentCreditHours: z.number().int().nonnegative(),
  standardAllowance: z.number().int().positive().nullable(),
  graduatingWithinOneYear: z.boolean(),
  maximumTotalHours: z.number().int().positive().nullable(),
  blockedReason: z.string().nullable(),
  courses: z.array(extraCreditCourseQuoteSchema),
});

export const createExtraCreditHoursRequestSchema = z
  .strictObject({
    studentId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, "Select an advising student."),
    courseCodes: z.array(z.string().trim().min(1).max(32)).min(1),
    requestedHours: z.number().int().positive(),
  })
  .refine(
    (input) =>
      new Set(input.courseCodes.map((code) => code.toUpperCase())).size ===
      input.courseCodes.length,
    {
      message: "Selected courses must be unique.",
    },
  );

export const extraCreditHoursRequestSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  advisorId: z.string(),
  academicTermId: z.string(),
  status: z.literal("pending"),
  requestedHours: z.number().int().positive(),
  courses: z.array(extraCreditCourseQuoteSchema),
  totalCost: z.number().int().nonnegative(),
  currentCreditHours: z.number().int().nonnegative(),
  maximumTotalHours: z.number().int().positive(),
  submittedAt: z.iso.datetime(),
});

export const extraCreditHoursContextQuerySchema = z.object({
  studentId: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, "Select an advising student."),
});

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
    method: "get",
    path: "/api/finance/extra-hours/context",
    summary: "Advisor eligibility and course prices for an extra credit hours request",
    request: { query: extraCreditHoursContextQuerySchema },
    responses: {
      200: {
        description: "Current load, allowance and catalogue course prices",
        content: json(extraCreditHoursContextSchema),
      },
      400: { description: "Invalid student or missing current term", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advisors may request extra credit hours", content: message },
      404: { description: "Target is missing or is not an advising student", content: message },
    },
  });
  registry.registerPath({
    method: "post",
    path: "/api/finance/extra-hours",
    summary: "Advisor requests extra credit hours for an advising student",
    request: {
      body: { content: json(createExtraCreditHoursRequestSchema) },
    },
    responses: {
      201: {
        description: "Pending extra credit hours request",
        content: json(extraCreditHoursRequestSchema),
      },
      400: { description: "Invalid request or credit-hour rule", content: message },
      401: { description: "Unauthenticated or inactive account" },
      403: { description: "Only advisors may request extra credit hours", content: message },
      404: { description: "Target is missing or is not an advising student", content: message },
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
