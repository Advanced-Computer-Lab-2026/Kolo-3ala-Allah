import { SlotChangeReviewError } from "./slot-change-review-service.js";
import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import {
  requestsService,
  SlotChangeRequestError,
  SwapDestinationError,
  SwapRequestError,
  type createRequestsService,
} from "./service.js";
import {
  createSlotChangeRequestSchema,
  createSwapRequestSchema,
  staffSlotChangeRequestQuerySchema,
  withdrawSlotChangeRequestParamsSchema,
  reviewSlotChangeRequestSchema,
  withdrawSwapRequestParamsSchema,
} from "./contract.js";

export function requestsRouter(
  auth: Auth,
  service: ReturnType<typeof createRequestsService> = requestsService,
) {
  const router = Router();
  router.use("/requests", requireAuth(auth));

  router.post("/requests/slot-change-requests", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students may request a slot change." });
      return;
    }

    const parsed = createSlotChangeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid slot-change request.",
      });
      return;
    }

    res.status(201).json(await service.createSlotChangeRequest(res.locals.user, parsed.data));
  });

  router.get("/requests/slot-change-requests", async (req, res) => {
    if (res.locals.user.role !== "advisor" && res.locals.user.role !== "coordinator") {
      res.status(403).json({
        message: "Only Advisors and Coordinators may view advising-student slot-change requests.",
      });
      return;
    }

    const parsed = staffSlotChangeRequestQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid search or filter parameters.",
      });
      return;
    }

    const hasFilters = Object.values(parsed.data).some((value) => value !== undefined);
    res.json(
      hasFilters
        ? await service.getSlotChangeRequestsForStaff(res.locals.user, parsed.data)
        : await service.getSlotChangeRequestsForStaff(res.locals.user),
    );
  });

  router.get("/requests/slot-change-requests/mine", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students may view their slot-change requests." });
      return;
    }

    res.json(await service.getMySlotChangeRequests(res.locals.user));
  });

  router.get("/requests/slot-change-requests/:id/comparison", async (req, res) => {
    const parsed = withdrawSlotChangeRequestParamsSchema.safeParse(req.params);
    // Service shares the REQ-46 role and assignment checks.
    if (res.locals.user.role !== "advisor" && res.locals.user.role !== "coordinator") {
      res
        .status(403)
        .json({ message: "Only Advisors and Coordinators may compare slot-change requests." });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid slot-change request identifier." });
      return;
    }
    res.set("Cache-Control", "no-store");
    res.json(await service.getSlotChangeComparison(res.locals.user, parsed.data.id));
  });

  router.get("/requests/slot-change-requests/:id", async (req, res) => {
    if (res.locals.user.role !== "advisor" && res.locals.user.role !== "coordinator") {
      res.status(403).json({
        message:
          "Only Advisors and Coordinators may view advising-student slot-change request details.",
      });
      return;
    }

    const parsed = withdrawSlotChangeRequestParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid slot-change request identifier." });
      return;
    }

    // Both names are retained for callers of the public REQ-46/48 service interfaces.
    const getDetails = service.getSlotChangeRequestDetails ?? service.getStaffSlotChangeRequestById;
    res.set("Cache-Control", "no-store");
    res.json(await getDetails(res.locals.user, parsed.data.id));
  });

  router.patch("/requests/slot-change-requests/:id/review", async (req, res) => {
    if (res.locals.user.role !== "advisor" && res.locals.user.role !== "coordinator") {
      res
        .status(403)
        .json({ message: "Only Advisors and Coordinators may review slot-change requests." });
      return;
    }
    const params = withdrawSlotChangeRequestParamsSchema.safeParse(req.params);
    const body = reviewSlotChangeRequestSchema.safeParse(req.body);
    if (!params.success || !body.success) {
      res.status(400).json({
        message: !params.success
          ? "Invalid slot-change request identifier."
          : !body.success
            ? body.error.issues[0]?.message
            : "Invalid review.",
      });
      return;
    }
    res.json(await service.reviewSlotChangeRequest(res.locals.user, params.data.id, body.data));
  });

  router.patch("/requests/slot-change-requests/:id/withdraw", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res
        .status(403)
        .json({ message: "Only advising students may withdraw slot-change requests." });
      return;
    }

    const parsed = withdrawSlotChangeRequestParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid slot-change request identifier." });
      return;
    }

    res.json(await service.withdrawSlotChangeRequest(res.locals.user, parsed.data.id));
  });

  router.get("/requests/swap-destinations", async (req, res) => {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    res.json(await service.getSwapDestinations(res.locals.user, studentId));
  });

  router.get("/requests/eligible-groups", async (req, res) => {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    res.json(await service.getSwapDestinations(res.locals.user, studentId));
  });

  router.post("/requests/swap-requests", async (req, res) => {
    if (res.locals.user.role !== "normal-student") {
      res
        .status(403)
        .json({ message: "Only normal students may submit whole-schedule swap requests." });
      return;
    }

    const parsed = createSwapRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid swap request." });
      return;
    }

    const request = await service.createSwapRequest(res.locals.user, parsed.data);
    res.status(201).json(request);
  });

  router.get("/requests/swap-requests/mine", async (_req, res) => {
    if (res.locals.user.role !== "normal-student") {
      res.status(403).json({ message: "Only normal students may view their swap requests." });
      return;
    }

    res.json(await service.getMySwapRequests(res.locals.user));
  });

  router.get("/requests/swap-requests/eligible", async (_req, res) => {
    if (res.locals.user.role !== "normal-student") {
      res
        .status(403)
        .json({ message: "Only normal students may view eligible open swap requests." });
      return;
    }

    res.json(await service.getEligibleSwapRequests(res.locals.user));
  });

  router.post("/requests/swap-requests/:id/complete", async (req, res) => {
    if (res.locals.user.role !== "normal-student") {
      res.status(403).json({ message: "Only normal students may complete swap requests." });
      return;
    }

    const parsed = withdrawSwapRequestParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid swap request identifier." });
      return;
    }

    res.json(await service.completeSwapRequest(res.locals.user, parsed.data.id));
  });

  router.patch("/requests/swap-requests/:id/withdraw", async (req, res) => {
    if (res.locals.user.role !== "normal-student") {
      res.status(403).json({ message: "Only normal students may withdraw their swap requests." });
      return;
    }

    const parsed = withdrawSwapRequestParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid swap request identifier." });
      return;
    }

    res.json(await service.withdrawSwapRequest(res.locals.user, parsed.data.id));
  });

  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (error instanceof SwapDestinationError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error instanceof SwapRequestError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error instanceof SlotChangeRequestError || error instanceof SlotChangeReviewError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      next(error);
    },
  );
  return router;
}
