import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { ScheduleExportError } from "../schedules/export-service.js";
import { CalendarAuthorizationError, CalendarError, calendarIntegration } from "./service.js";
import { callbackSchema, type AuthorizationFailure } from "./contract.js";
export function calendarRouter(auth: Auth, service = calendarIntegration) {
  const router = Router();
  router.use("/calendar/google", requireAuth(auth), (req, res, next) => {
    if (!["normal-student", "advising-student"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Student access required." });
      return;
    }
    if (req.method !== "GET" && !isTrustedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  router.get("/calendar/google/status", async (_req, res) => {
    res.json(await service.status(res.locals.user));
  });
  router.post("/calendar/google/connect", async (_req, res) => {
    if (!res.locals.authSessionId) {
      res.status(401).json({ message: "Sign in again before connecting Google Calendar." });
      return;
    }
    res.json(await service.connect(res.locals.user, res.locals.authSessionId));
  });
  router.post("/calendar/google/sync", async (_req, res) => {
    res.json(await service.sync(res.locals.user));
  });
  router.post("/calendar/google/disconnect", async (_req, res) => {
    res.json(await service.disconnect(res.locals.user));
  });
  router.get("/calendar/google/callback", async (req, res) => {
    const parsed = callbackSchema.safeParse(req.query);
    let result = "error";
    let reason: AuthorizationFailure = "invalid-state";
    if (parsed.success) {
      try {
        if (!res.locals.authSessionId) throw new CalendarAuthorizationError("invalid-state");
        await service.callback(res.locals.user, res.locals.authSessionId, parsed.data);
        result = "connected";
      } catch (error) {
        // Only fixed reason codes leave the server. Never log OAuth payloads or provider errors.
        reason =
          error instanceof CalendarAuthorizationError
            ? error.reason
            : error instanceof CalendarError && error.status === 409
              ? "in-progress"
              : error instanceof CalendarError && error.status === 503
                ? "configuration"
                : "provider-unavailable";
      }
    }
    res.redirect(
      303,
      `${process.env.WEB_ORIGIN ?? "http://localhost:5173"}/schedule?google=${result}${result === "error" ? `&reason=${reason}` : ""}`,
    );
  });
  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      _next: import("express").NextFunction,
    ) => {
      const known = error instanceof CalendarError || error instanceof ScheduleExportError;
      res.status(known ? error.status : 502).json({
        message: known ? error.message : "Google Calendar is unavailable. Please retry.",
      });
    },
  );
  return router;
}
