import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { createTermSchema } from "./contract.js";
import { DuplicateTermError, termService, type createTermService } from "./service.js";

export function termsRouter(
  auth: Auth,
  service: ReturnType<typeof createTermService> = termService,
) {
  const router = Router();
  router.use("/terms", requireAuth(auth), (_req, res, next) => {
    if (res.locals.user.role !== "administrator") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  });
  router.post("/terms", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = createTermSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid term data." });
      return;
    }
    try {
      res.status(201).json(await service.createTerm(parsed.data));
    } catch (error) {
      if (error instanceof DuplicateTermError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  return router;
}
