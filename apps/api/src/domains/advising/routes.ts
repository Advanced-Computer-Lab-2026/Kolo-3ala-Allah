import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getAdvisingStudents, searchAdvisingStudentRoster } from "./service.js";
import { advisingStudentsQuerySchema } from "./contract.js";

export function advisingRouter(
  auth: Auth,
  service: {
    getAdvisingStudents?: typeof getAdvisingStudents;
    searchAdvisingStudentRoster?: typeof searchAdvisingStudentRoster;
  } = {},
) {
  const resolvedService = {
    getAdvisingStudents: service.getAdvisingStudents ?? getAdvisingStudents,
    searchAdvisingStudentRoster: service.searchAdvisingStudentRoster ?? searchAdvisingStudentRoster,
  };

  const router = Router();

  router.get("/advising/students", requireAuth(auth), async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const parsed = advisingStudentsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid advising student search." });
      return;
    }

    const query = parsed.data.q?.trim();
    res.json(
      query
        ? await resolvedService.searchAdvisingStudentRoster(query)
        : await resolvedService.getAdvisingStudents(),
    );
  });

  return router;
}
