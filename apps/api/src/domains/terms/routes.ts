import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { createTermSchema, termParameterSchema, updateTermSchema } from "./contract.js";
import {
  DuplicateTermError,
  InvalidTermError,
  TermChangedError,
  termService,
  type createTermService,
} from "./service.js";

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
  router.get("/terms", async (_req, res) => {
    res.json(await service.listTerms());
  });
  router.patch("/terms/:termId", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = termParameterSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid term identifier." });
      return;
    }
    const parsed = updateTermSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid term data." });
      return;
    }
    try {
      const term = await service.updateTerm(params.data.termId, parsed.data);
      if (!term) {
        res.status(404).json({ message: "Academic term not found." });
        return;
      }
      res.json(term);
    } catch (error) {
      if (error instanceof InvalidTermError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (error instanceof DuplicateTermError || error instanceof TermChangedError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  return router;
}
