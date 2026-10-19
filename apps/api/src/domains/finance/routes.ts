import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import {
  ExtraHoursError,
  confirmInstallmentDeferral,
  getExtraHoursRequestById,
  getOwnDeferredCharges,
  getOwnExtraHoursRequests,
  getOwnWallet,
} from "./service.js";

export function financeRouter(
  auth: Auth,
  service: {
    getOwnWallet?: typeof getOwnWallet;
    getOwnExtraHoursRequests?: typeof getOwnExtraHoursRequests;
    getExtraHoursRequestById?: typeof getExtraHoursRequestById;
    confirmInstallmentDeferral?: typeof confirmInstallmentDeferral;
    getOwnDeferredCharges?: typeof getOwnDeferredCharges;
  } = {},
) {
  const resolvedService = {
    getOwnWallet: service.getOwnWallet ?? getOwnWallet,
    getOwnExtraHoursRequests: service.getOwnExtraHoursRequests ?? getOwnExtraHoursRequests,
    getExtraHoursRequestById: service.getExtraHoursRequestById ?? getExtraHoursRequestById,
    confirmInstallmentDeferral: service.confirmInstallmentDeferral ?? confirmInstallmentDeferral,
    getOwnDeferredCharges: service.getOwnDeferredCharges ?? getOwnDeferredCharges,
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

  router.get("/finance/extra-hours/requests", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can view extra-hours requests." });
      return;
    }

    res.json(await resolvedService.getOwnExtraHoursRequests(res.locals.user.id));
  });

  router.get("/finance/extra-hours/requests/:id", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can view extra-hours requests." });
      return;
    }

    try {
      const request = await resolvedService.getExtraHoursRequestById(
        res.locals.user.id,
        req.params.id,
      );
      if (!request) {
        res.status(404).json({ message: "Extra-hours request not found." });
        return;
      }
      res.json(request);
    } catch (error) {
      if (error instanceof ExtraHoursError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : "Service unavailable";
      res.status(500).json({ message });
    }
  });

  router.post("/finance/extra-hours/requests/:id/confirm-installment", async (req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can confirm installment deferral." });
      return;
    }

    try {
      const result = await resolvedService.confirmInstallmentDeferral(
        res.locals.user.id,
        req.params.id,
      );
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ExtraHoursError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : "Service unavailable";
      res.status(500).json({ message });
    }
  });

  router.get("/finance/deferred-charges", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can view deferred charges." });
      return;
    }

    res.json(await resolvedService.getOwnDeferredCharges(res.locals.user.id));
  });

  return router;
}
