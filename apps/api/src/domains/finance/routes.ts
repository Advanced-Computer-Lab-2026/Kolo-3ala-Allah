import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getOwnWallet } from "./service.js";

export function financeRouter(auth: Auth, service: { getOwnWallet?: typeof getOwnWallet } = {}) {
  const resolvedService = { getOwnWallet: service.getOwnWallet ?? getOwnWallet };
  const router = Router();

  router.use("/finance", requireAuth(auth));

  router.get("/finance/wallet", async (_req, res) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Only advising students can view their wallet." });
      return;
    }

    res.json(await resolvedService.getOwnWallet(res.locals.user.id));
  });

  return router;
}
