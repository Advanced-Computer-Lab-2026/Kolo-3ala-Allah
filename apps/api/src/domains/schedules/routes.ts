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
import { assignStandardScheduleGroupSchema } from "./contract.js";
import { assignStandardScheduleGroup, ScheduleAssignmentError } from "./service.js";
import {
  listStandardScheduleTemplates,
  updateStandardScheduleTemplate,
} from "./standard-template-service.js";
import { updateStandardScheduleTemplateSchema } from "./contract.js";

export function schedulesRouter(
  auth: Auth,
  service: ReturnType<typeof createCalendarService> = calendarService,
  reqService: ReturnType<typeof createRequestsService> = requestsService,
  assignGroup = assignStandardScheduleGroup,
  templates: {
    list?: typeof listStandardScheduleTemplates;
    update?: typeof updateStandardScheduleTemplate;
  } = {},
) {
  const resolvedTemplates = {
    list: templates.list ?? listStandardScheduleTemplates,
    update: templates.update ?? updateStandardScheduleTemplate,
  };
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

  router.put("/schedules/standard-group", async (req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }

    const parsed = assignStandardScheduleGroupSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: "Invalid schedule group assignment." });
      return;
    }

    const schedule = await assignGroup(
      parsed.data.studentUserId,
      parsed.data.academicTermId,
      parsed.data.groupNumber,
      res.locals.user.id,
    );

    res.status(200).json(schedule);
  });

  router.get("/schedules/standard-templates", async (_req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }

    res.json(await resolvedTemplates.list());
  });

  router.put("/schedules/standard-templates", async (req, res) => {
    if (res.locals.user.role !== "coordinator") {
      res.status(403).json({ message: "Coordinator access required." });
      return;
    }

    const parsed = updateStandardScheduleTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid standard schedule template." });
      return;
    }

    const updated = await resolvedTemplates.update(parsed.data);
    if (!updated) {
      res.status(404).json({ message: "Standard schedule template not found." });
      return;
    }

    res.json(updated);
  });

  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (error instanceof ScheduleAccessError || error instanceof ScheduleAssignmentError) {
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
