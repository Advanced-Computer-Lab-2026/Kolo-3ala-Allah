import { Router } from "express";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  createReservationSchema,
  cancelReservationSchema,
  reservationQuerySchema,
  reservationParamsSchema,
} from "./reservation-contract.js";
import {
  RoomBookingError,
  roomReservationService,
  type createRoomReservationService,
} from "./reservation-service.js";

export function roomReservationsRouter(
  auth: Auth,
  service: ReturnType<typeof createRoomReservationService> = roomReservationService,
) {
  const router = Router();
  router.use("/rooms/reservations", requireAuth(auth), (req, res, next) => {
    if (!["normal-student", "advising-student", "advisor"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Student or advisor access required." });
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
  router.post("/rooms/reservations", async (req, res) => {
    const result = await service.createReservation(
      res.locals.user,
      createReservationSchema.parse(req.body),
    );
    res.status(result.created ? 201 : 200).json(result.reservation);
  });
  router.get("/rooms/reservations", async (req, res) => {
    res.json(await service.listOwn(res.locals.user, reservationQuerySchema.parse(req.query)));
  });
  router.post("/rooms/reservations/:reservationId/cancel", async (req, res) => {
    const { reservationId } = reservationParamsSchema.parse(req.params);
    const { reason } = cancelReservationSchema.parse(req.body);
    res.json(await service.cancelOwn(res.locals.user, reservationId, reason));
  });
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError)
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid reservation data." });
    else if (error instanceof RoomBookingError)
      res.status(error.status).json({ message: error.message });
    else next(error);
  };
  router.use("/rooms/reservations", errors);
  return router;
}
