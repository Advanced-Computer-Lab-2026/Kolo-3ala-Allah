import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { schedulingPreferencesInputSchema } from "./preferences-contract.js";
import {
  SchedulingPreferencesError,
  schedulingPreferencesService,
  type createSchedulingPreferencesService,
} from "./preferences-service.js";

export function schedulingPreferencesRouter(
  auth: Auth,
  service: ReturnType<typeof createSchedulingPreferencesService> = schedulingPreferencesService,
) {
  const router = Router();
  router.use("/advising/preferences", requireAuth(auth), (_req, res, next) => {
    if (res.locals.user.role !== "advising-student") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  });
  router.get("/advising/preferences", async (_req, res) => {
    try {
      res.json(await service.get(res.locals.user));
    } catch (error) {
      if (error instanceof SchedulingPreferencesError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.put("/advising/preferences", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = schedulingPreferencesInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid preferences." });
      return;
    }
    try {
      res.json(await service.save(res.locals.user, parsed.data));
    } catch (error) {
      if (error instanceof SchedulingPreferencesError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.get("/advising/students/:studentId/preferences", requireAuth(auth), async (req, res) => {
    const actor = res.locals.user;
    if (actor.role !== "advisor" && actor.role !== "coordinator") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    const { studentId } = req.params;
    if (typeof studentId !== "string" || !/^[a-f\d]{24}$/i.test(studentId)) {
      res.status(400).json({ message: "Invalid student identifier." });
      return;
    }
    try {
      res.json(await service.getForStudent(actor, studentId));
    } catch (error) {
      if (error instanceof SchedulingPreferencesError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  return router;
}
