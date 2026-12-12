import { Router, type ErrorRequestHandler, type Request, type Response } from "express";
import { ZodError } from "zod";
import { AiError } from "../../infrastructure/ai/index.js";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import type { CurrentAccount } from "../accounts/service.js";
import {
  insightsFilterBodySchema,
  insightsFilterQuerySchema,
  studentInsightsParamsSchema,
  summaryParamsSchema,
} from "./contract.js";
import {
  canRegenerateInsights,
  InsightsAccessError,
  isInsightsStaffRole,
  isInsightsStudentRole,
} from "./scope.js";
import { insightsAiService, insightsTrendsService } from "./service.js";
import type { InsightsRouterServices } from "./types.js";

function extractCaller(res: Response): CurrentAccount {
  return res.locals.user as CurrentAccount;
}

function assertStaffCaller(caller: CurrentAccount): void {
  if (!isInsightsStaffRole(caller.role)) {
    throw new InsightsAccessError(
      403,
      "Academic insights are restricted to advisors, coordinators, and administrators.",
    );
  }
}

function assertRegenerateCaller(caller: CurrentAccount): void {
  if (!canRegenerateInsights(caller.role)) {
    throw new InsightsAccessError(
      403,
      "You are not permitted to regenerate academic insights analyses.",
    );
  }
}

function assertStudentCaller(caller: CurrentAccount): void {
  if (!isInsightsStudentRole(caller.role)) {
    throw new InsightsAccessError(
      403,
      "Per-semester recommendations are only available to students.",
    );
  }
}

function attachAbortController(req: Request, res: Response): AbortController {
  const controller = new AbortController();
  req.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  return controller;
}

export function insightsRouter(auth: Auth, services?: InsightsRouterServices) {
  const trends = services?.trends ?? insightsTrendsService;
  const ai = services?.ai ?? insightsAiService;
  const router = Router();

  router.use("/insights", requireAuth(auth), (req, res, next) => {
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !isTrustedRequestOrigin(req.get("origin"))
    ) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    next();
  });

  router.get("/insights/trends", async (req, res) => {
    const caller = extractCaller(res);
    assertStaffCaller(caller);
    const filters = insightsFilterQuerySchema.parse(req.query);
    res.json(await trends.getTrends(caller, filters));
  });

  router.get("/insights/summaries/:summaryId", async (req, res) => {
    const caller = extractCaller(res);
    assertStaffCaller(caller);
    const { summaryId } = summaryParamsSchema.parse(req.params);
    const filters = insightsFilterQuerySchema.parse(req.query);
    res.json(await trends.getSummaryDetail(caller, summaryId, filters));
  });

  router.get("/insights/group-analysis", async (req, res) => {
    const caller = extractCaller(res);
    assertStaffCaller(caller);
    const filters = insightsFilterQuerySchema.parse(req.query);
    if (!ai) {
      res.status(503).json({ message: "Insights AI service is not initialized." });
      return;
    }
    res.json(await ai.getCachedGroupAnalysis(caller, filters));
  });

  router.post("/insights/group-analysis/regenerate", async (req, res) => {
    const caller = extractCaller(res);
    assertRegenerateCaller(caller);
    const filters = insightsFilterBodySchema.parse(req.body ?? {});
    if (!ai) {
      res.status(503).json({ message: "Insights AI service is not initialized." });
      return;
    }
    const controller = attachAbortController(req, res);
    res.json(await ai.regenerateGroupAnalysis(caller, filters, controller.signal));
  });

  router.get("/insights/students/:studentId/recommendations", async (req, res) => {
    const caller = extractCaller(res);
    assertStaffCaller(caller);
    const { studentId } = studentInsightsParamsSchema.parse(req.params);
    if (!ai) {
      res.status(503).json({ message: "Insights AI service is not initialized." });
      return;
    }
    res.json(await ai.getStudentRecommendations(caller, studentId));
  });

  router.post("/insights/students/:studentId/recommendations/regenerate", async (req, res) => {
    const caller = extractCaller(res);
    assertRegenerateCaller(caller);
    const { studentId } = studentInsightsParamsSchema.parse(req.params);
    if (!ai) {
      res.status(503).json({ message: "Insights AI service is not initialized." });
      return;
    }
    const controller = attachAbortController(req, res);
    res.json(await ai.regenerateStudentRecommendations(caller, studentId, controller.signal));
  });

  router.get("/insights/me/term-recommendations", async (_req, res) => {
    const caller = extractCaller(res);
    assertStudentCaller(caller);
    if (!ai) {
      res.status(503).json({ message: "Insights AI service is not initialized." });
      return;
    }
    res.json(await ai.getMyTermRecommendations(caller));
  });

  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError) {
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid insights input." });
      return;
    }
    if (error instanceof InsightsAccessError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    if (error instanceof AiError) {
      res.status(error.statusCode).json({ message: error.message, code: error.code });
      return;
    }
    next(error);
  };

  router.use("/insights", errors);
  return router;
}
