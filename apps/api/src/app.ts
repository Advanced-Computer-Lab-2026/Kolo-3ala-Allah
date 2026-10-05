import express from "express";
import { systemRouter } from "./domains/system/routes.js";
import { toNodeHandler } from "better-auth/node";
import type { Auth } from "./infrastructure/auth.js";
import { accountsRouter } from "./domains/accounts/routes.js";
import { getOwnProfile, getAllStudents, getStudentDetails } from "./domains/accounts/service.js";
import { notificationsRouter } from "./domains/notifications/routes.js";
import { createNotificationService } from "./domains/notifications/service.js";
import { schedulesRouter } from "./domains/schedules/routes.js";
import { getStudentSchedule, getRegisteredCourseDetails } from "./domains/schedules/service.js";

export function createApp(
  auth: Auth,
  services: {
    profiles?: {
      getOwnProfile?: typeof getOwnProfile;
      getAllStudents?: typeof getAllStudents;
      getStudentDetails?: typeof getStudentDetails;
    };
    notifications?: ReturnType<typeof createNotificationService>;
    schedules?: {
      getStudentSchedule?: typeof getStudentSchedule;
      getRegisteredCourseDetails?: typeof getRegisteredCourseDetails;
    };
  } = {},
) {
  const app = express();
  const allowed = new Set([
    "POST /sign-in/email",
    "POST /sign-out",
    "POST /email-otp/request-password-reset",
    "POST /email-otp/reset-password",
  ]);
  app.use("/api/auth", (req, res, next) => {
    if (!allowed.has(`${req.method} ${req.path}`)) {
      res.sendStatus(404);
      return;
    }
    next();
  });
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use(express.json());
  app.use("/api", accountsRouter(auth, services.profiles));
  app.use("/api", notificationsRouter(auth, services.notifications));
  app.use("/api", schedulesRouter(auth, services.schedules));

  app.use("/api", systemRouter);
  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      console.error("API request failed", error);
      res.status(500).json({ message: "The service is unavailable. Please try again." });
    },
  );

  return app;
}
