import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import {
  calendarService,
  ScheduleAccessError,
  type createCalendarService,
} from "./calendar-service.js";
import { studentParameterSchema } from "./calendar-contract.js";
import {
  requestsService,
  SwapDestinationError,
  type createRequestsService,
} from "../requests/service.js";

export function schedulesRouter(
  auth: Auth,
  service: ReturnType<typeof createCalendarService> = calendarService,
  reqService: ReturnType<typeof createRequestsService> = requestsService,
) {
  const router = Router();
  router.use("/schedules", requireAuth(auth));
  router.get("/schedules/me", async (_req, res) => {
    res.json(await service.getWeeklySchedule(res.locals.user, res.locals.user.id));
  });
  router.get("/schedules/students", async (_req, res) => {
    res.json(await service.listStudents(res.locals.user));
  });
  router.get("/schedules/students/:studentId", async (req, res) => {
    const parsed = studentParameterSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid student identifier." });
      return;
    }
    res.json(await service.getWeeklySchedule(res.locals.user, parsed.data.studentId));
  });
  router.get("/schedules/swap-destinations", async (req, res) => {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    res.json(await reqService.getSwapDestinations(res.locals.user, studentId));
  });
  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (error instanceof ScheduleAccessError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error instanceof SwapDestinationError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      next(error);
    },
  );
  return router;
}
