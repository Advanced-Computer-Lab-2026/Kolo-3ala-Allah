import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import {
  confirmDeferredExtraHours,
  ExtraHoursSettlementError,
  getApprovedExtraHours,
  getOwnWallet,
} from "./service.js";
import { deferExtraHoursParamsSchema } from "./contract.js";

export function financeRouter(
  auth: Auth,
  service: {
    getOwnWallet?: typeof getOwnWallet;
    getApprovedExtraHours?: typeof getApprovedExtraHours;
    confirmDeferredExtraHours?: typeof confirmDeferredExtraHours;
  } = {},
) {
  const resolvedService = {
    getOwnWallet: service.getOwnWallet ?? getOwnWallet,
    getApprovedExtraHours: service.getApprovedExtraHours ?? getApprovedExtraHours,
    confirmDeferredExtraHours: service.confirmDeferredExtraHours ?? confirmDeferredExtraHours,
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

  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (error instanceof ExtraHoursSettlementError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      next(error);
    },
  );

  return router;
}
