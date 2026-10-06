import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getAdvisingStudents } from "./service.js";

export function advisingRouter(
  auth: Auth,
  service: {
    getAdvisingStudents?: typeof getAdvisingStudents;
  } = {},
) {
  const resolvedService = {
    getAdvisingStudents: service.getAdvisingStudents ?? getAdvisingStudents,
  };

  const router = Router();

  router.get("/advising/students", requireAuth(auth), async (_req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    res.json(await resolvedService.getAdvisingStudents());
  });

  return router;
}
