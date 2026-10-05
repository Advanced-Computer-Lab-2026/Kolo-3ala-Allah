import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getStudentSchedule, getRegisteredCourseDetails, DraftNotReadyError } from "./service.js";

export function schedulesRouter(
  auth: Auth,
  services: {
    getStudentSchedule?: typeof getStudentSchedule;
    getRegisteredCourseDetails?: typeof getRegisteredCourseDetails;
  } = {},
) {
  const router = Router();
  router.use("/schedules", requireAuth(auth));

  router.get("/schedules/my-schedule", async (req, res) => {
    try {
      const user = res.locals.user;
      if (user.role !== "normal-student" && user.role !== "advising-student") {
        res.status(403).json({
          message: "Only normal and advising students have a registered course schedule.",
        });
        return;
      }
      const fn = services.getStudentSchedule ?? getStudentSchedule;
      const termId =
        typeof req.query.academicTermId === "string" ? req.query.academicTermId : undefined;
      const schedule = await fn(user, termId ? { termId } : undefined);
      res.json(schedule);
    } catch (error: any) {
      if (error instanceof DraftNotReadyError || error?.code === "DRAFT_NOT_READY") {
        res.status(403).json({
          message: error.message || "Schedule draft is not yet ready for student review.",
          code: "DRAFT_NOT_READY",
        });
        return;
      }
      res.status(500).json({ message: error?.message ?? "Failed to fetch student schedule." });
    }
  });

  router.get("/schedules/my-schedule/courses/:courseCode", async (req, res) => {
    try {
      const user = res.locals.user;
      if (user.role !== "normal-student" && user.role !== "advising-student") {
        res.status(403).json({
          message: "Only normal and advising students have a registered course schedule.",
        });
        return;
      }
      const fn = services.getRegisteredCourseDetails ?? getRegisteredCourseDetails;
      const termId =
        typeof req.query.academicTermId === "string" ? req.query.academicTermId : undefined;
      const course = await fn(user, req.params.courseCode, termId ? { termId } : undefined);
      if (!course) {
        res.status(404).json({
          message: `Course '${req.params.courseCode}' not found in registered courses.`,
        });
        return;
      }
      res.json(course);
    } catch (error: any) {
      if (error instanceof DraftNotReadyError || error?.code === "DRAFT_NOT_READY") {
        res.status(403).json({
          message: error.message || "Schedule draft is not yet ready for student review.",
          code: "DRAFT_NOT_READY",
        });
        return;
      }
      res.status(500).json({ message: error?.message ?? "Failed to fetch course details." });
    }
  });

  return router;
}
