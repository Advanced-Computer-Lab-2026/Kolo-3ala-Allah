import { Router } from "express";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  staffReservationQuerySchema,
  staffBlockQuerySchema,
  staffReasonSchema,
  createRoomBlockSchema,
  roomBlockParamsSchema,
} from "./staff-contract.js";
import { reservationParamsSchema } from "./reservation-contract.js";
import { RoomBookingError } from "./reservation-service.js";
import { roomStaffService, type createRoomStaffService } from "./staff-service.js";

export function roomStaffRouter(
  auth: Auth,
  service: ReturnType<typeof createRoomStaffService> = roomStaffService,
) {
  const router = Router();
  router.use("/rooms/staff", requireAuth(auth), (req, res, next) => {
    if (!["administrator", "coordinator"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Administrator or coordinator access required." });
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
  router.get("/rooms/staff/reservations", async (req, res) =>
    res.json(
      await service.listReservations(res.locals.user, staffReservationQuerySchema.parse(req.query)),
    ),
  );
  router.post("/rooms/staff/reservations/:reservationId/cancel", async (req, res) => {
    const { reservationId } = reservationParamsSchema.parse(req.params),
      { reason } = staffReasonSchema.parse(req.body);
    res.json(await service.cancelReservation(res.locals.user, reservationId, reason));
  });
  router.get("/rooms/staff/blocks", async (req, res) =>
    res.json(await service.listBlocks(res.locals.user, staffBlockQuerySchema.parse(req.query))),
  );
  router.post("/rooms/staff/blocks", async (req, res) =>
    res
      .status(201)
      .json(await service.createBlock(res.locals.user, createRoomBlockSchema.parse(req.body))),
  );
  router.post("/rooms/staff/blocks/:blockId/remove", async (req, res) => {
    const { blockId } = roomBlockParamsSchema.parse(req.params),
      { reason } = staffReasonSchema.parse(req.body);
    res.json(await service.removeBlock(res.locals.user, blockId, reason));
  });
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError)
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid staff room request." });
    else if (error instanceof RoomBookingError)
      res.status(error.status).json({ message: error.message });
    else next(error);
  };
  router.use("/rooms/staff", errors);
  return router;
}
