import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getExtraHoursFinanceSummary } from "./finance-summary.js";
import {
  confirmDeferredExtraHours,
  confirmPaidExtraHours,
  cancelStripeCheckout,
  syncStripeCheckouts,
  ExtraHoursSettlementError,
  getApprovedExtraHours,
  getExtraHoursFinancialRecordDetail,
  getOwnExtraHoursHistory,
  getOwnExtraHoursReceipt,
  getOwnWallet,
  reverseExtraHoursRequest,
  searchExtraHoursFinancialRecords,
} from "./service.js";
import {
  createExtraCreditHoursRequestSchema,
  deferExtraHoursParamsSchema,
  payExtraHoursParamsSchema,
  payExtraHoursBodySchema,
  extraHoursReceiptParamsSchema,
  extraCreditHoursContextQuerySchema,
  extraCreditHoursSearchQuerySchema,
  extraHoursDecisionBodySchema,
  extraHoursDecisionParamsSchema,
  extraHoursFinancialRecordDetailParamsSchema,
  extraHoursFinancialRecordSearchQuerySchema,
  extraHoursFinanceSummaryQuerySchema,
  extraHoursRequestingAdvisorsQuerySchema,
  advisorExtraHoursRequestsQuerySchema,
  withdrawExtraHoursParamsSchema,
  reverseExtraHoursParamsSchema,
  requestExtraHoursReversalParamsSchema,
  declineExtraHoursReversalParamsSchema,
} from "./contract.js";
import { generateExtraHoursReceiptPdf } from "./receipt-pdf.js";
import { extraCreditHoursService, ExtraCreditHoursRequestError } from "./extra-credit-hours.js";
import {
  declineExtraHoursReversalRequest,
  requestExtraHoursReversal,
} from "./extra-hours-reversal-request.js";

export function financeRouter(
  auth: Auth,
  service: {
    getOwnWallet?: typeof getOwnWallet;
    getOwnExtraHoursHistory?: typeof getOwnExtraHoursHistory;
    getOwnExtraHoursReceipt?: typeof getOwnExtraHoursReceipt;
    getApprovedExtraHours?: typeof getApprovedExtraHours;
    confirmDeferredExtraHours?: typeof confirmDeferredExtraHours;
    confirmPaidExtraHours?: typeof confirmPaidExtraHours;
    cancelStripeCheckout?: typeof cancelStripeCheckout;
    syncStripeCheckouts?: typeof syncStripeCheckouts;
    searchExtraHoursFinancialRecords?: typeof searchExtraHoursFinancialRecords;
    getExtraHoursFinanceSummary?: typeof getExtraHoursFinanceSummary;
    getExtraHoursFinancialRecordDetail?: typeof getExtraHoursFinancialRecordDetail;
    reverseExtraHoursRequest?: typeof reverseExtraHoursRequest;
    getExtraCreditHoursContext?: typeof extraCreditHoursService.getContext;
    createExtraCreditHoursRequest?: typeof extraCreditHoursService.createRequest;
    searchExtraHoursByStudentId?: typeof extraCreditHoursService.searchByStudentId;
    listRequestingAdvisors?: typeof extraCreditHoursService.listRequestingAdvisors;
    decideExtraHoursRequest?: typeof extraCreditHoursService.decideRequest;
    listOwnExtraHoursRequests?: typeof extraCreditHoursService.listOwnRequests;
    withdrawExtraHoursRequest?: typeof extraCreditHoursService.withdrawRequest;
    requestExtraHoursReversal?: typeof requestExtraHoursReversal;
    declineExtraHoursReversalRequest?: typeof declineExtraHoursReversalRequest;
  } = {},
) {
  const resolvedService = {
    getOwnWallet: service.getOwnWallet ?? getOwnWallet,
    getOwnExtraHoursHistory: service.getOwnExtraHoursHistory ?? getOwnExtraHoursHistory,
    getOwnExtraHoursReceipt: service.getOwnExtraHoursReceipt ?? getOwnExtraHoursReceipt,
    getApprovedExtraHours: service.getApprovedExtraHours ?? getApprovedExtraHours,
    confirmDeferredExtraHours: service.confirmDeferredExtraHours ?? confirmDeferredExtraHours,
    confirmPaidExtraHours: service.confirmPaidExtraHours ?? confirmPaidExtraHours,
    cancelStripeCheckout: service.cancelStripeCheckout ?? cancelStripeCheckout,
    syncStripeCheckouts: service.syncStripeCheckouts ?? syncStripeCheckouts,
    searchExtraHoursFinancialRecords:
      service.searchExtraHoursFinancialRecords ?? searchExtraHoursFinancialRecords,
    getExtraHoursFinanceSummary: service.getExtraHoursFinanceSummary ?? getExtraHoursFinanceSummary,
    getExtraHoursFinancialRecordDetail:
      service.getExtraHoursFinancialRecordDetail ?? getExtraHoursFinancialRecordDetail,
    reverseExtraHoursRequest: service.reverseExtraHoursRequest ?? reverseExtraHoursRequest,
    getExtraCreditHoursContext:
      service.getExtraCreditHoursContext ?? extraCreditHoursService.getContext,
    createExtraCreditHoursRequest:
      service.createExtraCreditHoursRequest ?? extraCreditHoursService.createRequest,
    searchExtraHoursByStudentId:
      service.searchExtraHoursByStudentId ?? extraCreditHoursService.searchByStudentId,
    listRequestingAdvisors:
      service.listRequestingAdvisors ?? extraCreditHoursService.listRequestingAdvisors,
    decideExtraHoursRequest:
      service.decideExtraHoursRequest ?? extraCreditHoursService.decideRequest,
    listOwnExtraHoursRequests:
      service.listOwnExtraHoursRequests ?? extraCreditHoursService.listOwnRequests,
    withdrawExtraHoursRequest:
      service.withdrawExtraHoursRequest ?? extraCreditHoursService.withdrawRequest,
    requestExtraHoursReversal: service.requestExtraHoursReversal ?? requestExtraHoursReversal,
    declineExtraHoursReversalRequest:
      service.declineExtraHoursReversalRequest ?? declineExtraHoursReversalRequest,
  };
  const router = Router();

  router.use("/finance", requireAuth(auth));

  router.get("/finance/wallet", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can view their wallet." });
      return;
    }

    res.json(await resolvedService.getOwnWallet(res.locals.user.id));
  });

  router.get("/finance/extra-hours/history", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students can view their extra-hours history." });
      return;
    }

    res.json(await resolvedService.getOwnExtraHoursHistory(res.locals.user.id));
  });

  router.get("/finance/extra-hours/:id/receipt", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students may view payment documents." });
      return;
    }
    const parsed = extraHoursReceiptParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    res.json(await resolvedService.getOwnExtraHoursReceipt(res.locals.user.id, parsed.data.id));
  });

  router.get("/finance/extra-hours/:id/receipt.pdf", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students may download payment documents." });
      return;
    }
    const parsed = extraHoursReceiptParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    const receipt = await resolvedService.getOwnExtraHoursReceipt(
      res.locals.user.id,
      parsed.data.id,
    );
    const pdf = await generateExtraHoursReceiptPdf(receipt);
    const documentName =
      receipt.type === "payment-receipt" ? "payment-receipt" : "deferred-payment-confirmation";
    res
      .status(200)
      .type("application/pdf")
      .set("Content-Disposition", `attachment; filename="${documentName}-${receipt.requestId}.pdf"`)
      .send(pdf);
  });

  router.get("/finance/extra-hours/finance-summary", async (req, res) => {
    if (res.locals.user.role !== "coordinator" && res.locals.user.role !== "administrator") {
      res.status(403).json({
        message: "Only coordinators and administrators may view the extra-hours finance summary.",
      });
      return;
    }
    const parsed = extraHoursFinanceSummaryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Provide a valid academic term identifier.",
      });
      return;
    }
    res.json(await resolvedService.getExtraHoursFinanceSummary(parsed.data.termId));
  });

  router.get("/finance/extra-hours/financial-records", async (req, res) => {
    if (res.locals.user.role !== "coordinator" && res.locals.user.role !== "administrator") {
      res.status(403).json({
        message: "Only coordinators and administrators may view extra-hours financial records.",
      });
      return;
    }
    const keys = [
      "studentId",
      "requestId",
      "transactionReference",
      "deferredChargeReference",
      "dateFrom",
      "dateTo",
      "settlementOption",
      "status",
      "paymentMethod",
      "awaitingReversal",
    ] as const;
    for (const key of keys) {
      if (Array.isArray(req.query[key])) {
        res.status(400).json({ message: "Provide exactly one value for each search identifier." });
        return;
      }
    }
    const parsed = extraHoursFinancialRecordSearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Provide valid search identifiers and filters.",
      });
      return;
    }
    res.json(await resolvedService.searchExtraHoursFinancialRecords(parsed.data));
  });

  router.get("/finance/extra-hours/financial-records/:requestId", async (req, res) => {
    if (res.locals.user.role !== "coordinator" && res.locals.user.role !== "administrator") {
      res.status(403).json({
        message:
          "Only coordinators and administrators may view extra-hours financial record details.",
      });
      return;
    }
    const parsed = extraHoursFinancialRecordDetailParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        message:
          parsed.error.issues[0]?.message ?? "Invalid extra-hours financial record identifier.",
      });
      return;
    }
    const detail = await resolvedService.getExtraHoursFinancialRecordDetail(parsed.data.requestId);
    if (!detail) {
      res.status(404).json({ message: "Extra-hours financial record not found." });
      return;
    }
    res.json(detail);
  });

  router.post("/finance/extra-hours/financial-records/:requestId/reversal", async (req, res) => {
    if (res.locals.user.role !== "coordinator" && res.locals.user.role !== "administrator") {
      res
        .status(403)
        .json({ message: "Only coordinators and administrators may reverse extra-hours charges." });
      return;
    }
    const parsed = reverseExtraHoursParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid financial record identifier.",
      });
      return;
    }
    res.json(
      await resolvedService.reverseExtraHoursRequest(res.locals.user.id, parsed.data.requestId),
    );
  });

  router.get("/finance/extra-hours/context", async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Advisor access required." });
      return;
    }
    const parsed = extraCreditHoursContextQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Select an advising student." });
      return;
    }
    res.json(
      await resolvedService.getExtraCreditHoursContext(res.locals.user, parsed.data.studentId),
    );
  });

  router.post("/finance/extra-hours", async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Advisor access required." });
      return;
    }
    const parsed = createExtraCreditHoursRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid extra credit hours request.",
      });
      return;
    }
    res
      .status(201)
      .json(await resolvedService.createExtraCreditHoursRequest(res.locals.user, parsed.data));
  });

  router.get("/finance/extra-hours/mine", async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Advisor access required." });
      return;
    }
    const parsed = advisorExtraHoursRequestsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Select an advising student." });
      return;
    }
    res.json(
      await resolvedService.listOwnExtraHoursRequests(res.locals.user, parsed.data.studentId),
    );
  });

  router.post("/finance/extra-hours/:id/withdraw", async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Advisor access required." });
      return;
    }
    const parsed = withdrawExtraHoursParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    res.json(await resolvedService.withdrawExtraHoursRequest(res.locals.user, parsed.data.id));
  });

  router.post("/finance/extra-hours/:id/request-reversal", async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Advisor access required." });
      return;
    }
    const parsed = requestExtraHoursReversalParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    res.json(await resolvedService.requestExtraHoursReversal(res.locals.user, parsed.data.id));
  });

  router.post(
    "/finance/extra-hours/financial-records/:requestId/reversal-request/decline",
    async (req, res) => {
      if (res.locals.user.role !== "coordinator" && res.locals.user.role !== "administrator") {
        res.status(403).json({
          message: "Only coordinators and administrators may decline cancellation requests.",
        });
        return;
      }
      const parsed = declineExtraHoursReversalParamsSchema.safeParse(req.params);
      if (!parsed.success) {
        res.status(400).json({ message: "Invalid financial record identifier." });
        return;
      }
      res.json(
        await resolvedService.declineExtraHoursReversalRequest(
          res.locals.user,
          parsed.data.requestId,
        ),
      );
    },
  );

  router.get("/finance/extra-hours/advisors", async (req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }
    if (Array.isArray(req.query.studentId)) {
      res.status(400).json({ message: "Provide one student ID." });
      return;
    }
    const parsed = extraHoursRequestingAdvisorsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid student ID.",
      });
      return;
    }
    res.json(await resolvedService.listRequestingAdvisors(parsed.data.studentId));
  });

  router.get("/finance/extra-hours", async (req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }
    const repeated = [
      ["studentId", "Provide one student ID."],
      ["advisorId", "Provide one requesting Advisor."],
      ["decision", "Provide one Coordinator decision."],
      ["settlementOption", "Provide one settlement option."],
      ["settlementStatus", "Provide one settlement status."],
    ] as const;
    for (const [key, message] of repeated) {
      if (Array.isArray(req.query[key])) {
        res.status(400).json({ message });
        return;
      }
    }
    const parsed = extraCreditHoursSearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid extra-hours search query.",
      });
      return;
    }
    const filters = {
      ...(parsed.data.advisorId ? { advisorId: parsed.data.advisorId } : {}),
      ...(parsed.data.decision ? { decision: parsed.data.decision } : {}),
      ...(parsed.data.settlementOption ? { settlementOption: parsed.data.settlementOption } : {}),
      ...(parsed.data.settlementStatus ? { settlementStatus: parsed.data.settlementStatus } : {}),
    };
    res.json(await resolvedService.searchExtraHoursByStudentId(parsed.data.studentId, filters));
  });

  router.post("/finance/extra-hours/:id/decision", async (req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }
    const params = extraHoursDecisionParamsSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    const body = extraHoursDecisionBodySchema.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({
        message: body.error.issues[0]?.message ?? "Enter a response note.",
      });
      return;
    }
    res.json(
      await resolvedService.decideExtraHoursRequest(res.locals.user, params.data.id, body.data),
    );
  });

  router.get("/finance/extra-hours/approved", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students may view approved extra-hours requests." });
      return;
    }
    res.json(await resolvedService.getApprovedExtraHours(res.locals.user.id));
  });

  router.post("/finance/extra-hours/:id/defer", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students may confirm deferred payment." });
      return;
    }
    const parsed = deferExtraHoursParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    res.json(await resolvedService.confirmDeferredExtraHours(res.locals.user.id, parsed.data.id));
  });

  router.post("/finance/extra-hours/:id/pay", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students may pay approved extra-hours requests." });
      return;
    }
    const parsed = payExtraHoursParamsSchema.safeParse(req.params);
    const body = payExtraHoursBodySchema.safeParse(req.body);
    if (!parsed.success || !body.success) {
      res.status(400).json({ message: "Provide a valid request identifier and payment method." });
      return;
    }
    res.json(
      await resolvedService.confirmPaidExtraHours(
        res.locals.user.id,
        parsed.data.id,
        body.data.method,
      ),
    );
  });

  router.post("/finance/extra-hours/sync-checkout", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students may synchronize their Stripe Checkout." });
      return;
    }
    res.json(await resolvedService.syncStripeCheckouts(res.locals.user.id));
  });

  router.post("/finance/extra-hours/:id/cancel-checkout", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students may cancel their Stripe Checkout." });
      return;
    }
    const parsed = payExtraHoursParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid extra-hours request identifier." });
      return;
    }
    res.json(await resolvedService.cancelStripeCheckout(res.locals.user.id, parsed.data.id));
  });

  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (
        error instanceof ExtraHoursSettlementError ||
        error instanceof ExtraCreditHoursRequestError
      ) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      next(error);
    },
  );

  return router;
}
