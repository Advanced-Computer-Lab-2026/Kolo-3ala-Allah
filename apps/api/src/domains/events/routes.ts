import { Router, type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { createEventSchema, eventIdSchema, updateEventSchema } from "./contract.js";
import { EventError, eventService } from "./service.js";

export function eventsRouter(auth: Auth) {
  const router = Router();
  router.use("/events", requireAuth(auth), (req, res, next) => {
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !isTrustedRequestOrigin(req.get("origin"))
    ) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    next();
  });
  router.post("/events", async (req, res) => {
    res
      .status(201)
      .json(await eventService.create(res.locals.user, createEventSchema.parse(req.body)));
  });
  router.get("/events", async (_req, res) => {
    res.json(await eventService.list(res.locals.user));
  });
  router.get("/events/:eventId", async (req, res) => {
    const { eventId } = eventIdSchema.parse(req.params);
    res.json(await eventService.get(res.locals.user, eventId));
  });
  router.patch("/events/:eventId", async (req, res) => {
    const { eventId } = eventIdSchema.parse(req.params);
    res.json(
      await eventService.update(res.locals.user, eventId, updateEventSchema.parse(req.body)),
    );
  });
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError)
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid event input." });
    else if (error instanceof EventError) res.status(error.status).json({ message: error.message });
    else next(error);
  };
  router.use("/events", errors);
  return router;
}
