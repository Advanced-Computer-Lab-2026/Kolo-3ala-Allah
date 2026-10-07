import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { requestsService, SwapDestinationError, type createRequestsService } from "./service.js";

export function requestsRouter(
  auth: Auth,
  service: ReturnType<typeof createRequestsService> = requestsService,
) {
  const router = Router();
  router.use("/requests", requireAuth(auth));

  router.get("/requests/swap-destinations", async (req, res) => {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    res.json(await service.getSwapDestinations(res.locals.user, studentId));
  });

  router.get("/requests/eligible-groups", async (req, res) => {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    res.json(await service.getSwapDestinations(res.locals.user, studentId));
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
      next(error);
    },
  );
  return router;
}
