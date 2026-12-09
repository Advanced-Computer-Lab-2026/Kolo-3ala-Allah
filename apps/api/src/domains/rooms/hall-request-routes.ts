import { roomAvailabilityService } from "./availability-service.js";
import { roomAvailabilityQuerySchema } from "./availability-contract.js";
import { InvalidRoomError } from "./service.js";
import { Router, type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { hallRequestService } from "./hall-request-service.js";
import {
  createHallRequestSchema,
  hallRequestQuerySchema,
  hallRequestParamsSchema,
  hallDecisionSchema,
  withdrawHallRequestSchema,
} from "./hall-request-contract.js";
import { RoomBookingError } from "./reservation-service.js";
export function hallRequestsRouter(auth: Auth) {
  const router = Router();
  router.use("/rooms/hall-requests", requireAuth(auth), (req, res, next) => {
    if (
      !["advisor", "normal-student", "advising-student", "administrator", "coordinator"].includes(
        res.locals.user.role,
      )
    ) {
      res.status(403).json({ message: "Advisor or approval staff access required." });
      return;
    }
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !isTrustedRequestOrigin(req.get("origin"))
    ) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    next();
  });
  router.get("/rooms/hall-requests/availability", async (req, res) => {
    if (
      res.locals.user.role !== "advisor" &&
      !(await hallRequestService.isClubHead(res.locals.user.id))
    ) {
      res.status(403).json({ message: "Advisor or club head access required." });
      return;
    }
    res.json(
      await roomAvailabilityService.findAvailability(
        roomAvailabilityQuerySchema.parse(req.query),
        "lecture-hall",
      ),
    );
  });
  router.post("/rooms/hall-requests", async (req, res) => {
    const result = await hallRequestService.submit(
      res.locals.user,
      createHallRequestSchema.parse(req.body),
    );
    res.status(result.created ? 201 : 200).json(result.request);
  });
  router.get("/rooms/hall-requests", async (req, res) => {
    res.json(
      await hallRequestService.list(res.locals.user, hallRequestQuerySchema.parse(req.query)),
    );
  });
  router.post("/rooms/hall-requests/:requestId/decision", async (req, res) => {
    const { requestId } = hallRequestParamsSchema.parse(req.params);
    res.json(
      await hallRequestService.decide(
        res.locals.user,
        requestId,
        hallDecisionSchema.parse(req.body),
      ),
    );
  });
  router.post("/rooms/hall-requests/:requestId/withdraw", async (req, res) => {
    const { requestId } = hallRequestParamsSchema.parse(req.params);
    res.json(
      await hallRequestService.withdraw(
        res.locals.user,
        requestId,
        withdrawHallRequestSchema.parse(req.body),
      ),
    );
  });
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError)
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid hall request." });
    else if (error instanceof InvalidRoomError) res.status(400).json({ message: error.message });
    else if (error instanceof RoomBookingError)
      res.status(error.status).json({ message: error.message });
    else next(error);
  };
  router.use("/rooms/hall-requests", errors);
  return router;
}
