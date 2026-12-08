import { Router } from "express";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  createRoomSchema,
  updateRoomSchema,
  reviewRoomSchema,
  roomParamsSchema,
  roomQuerySchema,
  roomDiscoveryQuerySchema,
  updateBookingPolicySchema,
} from "./contract.js";
import {
  roomService,
  type createRoomService,
  InvalidRoomError,
  RoomConflictError,
} from "./service.js";

export function roomsRouter(
  auth: Auth,
  service: ReturnType<typeof createRoomService> = roomService,
) {
  const router = Router();
  router.use("/rooms", requireAuth(auth), (req, res, next) => {
    if (!["administrator", "coordinator"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Administrator or coordinator role required." });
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
  router.get("/rooms", async (req, res) => {
    res.json(await service.listRooms(roomQuerySchema.parse(req.query)));
  });
  router.get("/rooms/discovery", async (req, res) => {
    res.json(await service.discoverRooms(roomDiscoveryQuerySchema.parse(req.query)));
  });
  router.get("/rooms/policy", async (_req, res) => {
    res.json(await service.getPolicy());
  });
  router.put("/rooms/policy", async (req, res) => {
    res.json(
      await service.updatePolicy(updateBookingPolicySchema.parse(req.body), res.locals.user.id),
    );
  });
  router.post("/rooms", async (req, res) => {
    res.status(201).json(await service.createRoom(createRoomSchema.parse(req.body)));
  });
  router.get("/rooms/:roomId", async (req, res) => {
    const { roomId } = roomParamsSchema.parse(req.params);
    const room = await service.getRoom(roomId);
    if (!room) {
      res.status(404).json({ message: "Room not found." });
      return;
    }
    res.json(room);
  });
  router.patch("/rooms/:roomId", async (req, res) => {
    const { roomId } = roomParamsSchema.parse(req.params);
    const room = await service.updateRoom(roomId, updateRoomSchema.parse(req.body));
    if (!room) {
      res.status(404).json({ message: "Room not found." });
      return;
    }
    res.json(room);
  });
  router.post("/rooms/:roomId/review", async (req, res) => {
    const { roomId } = roomParamsSchema.parse(req.params);
    const { revision } = reviewRoomSchema.parse(req.body);
    const room = await service.reviewRoom(roomId, revision, res.locals.user.id);
    if (!room) {
      res.status(404).json({ message: "Room not found." });
      return;
    }
    res.json(room);
  });
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (error instanceof ZodError) {
      res.status(400).json({ message: error.issues[0]?.message ?? "Invalid room data." });
    } else if (error instanceof InvalidRoomError) {
      res.status(400).json({ message: error.message });
    } else if (error instanceof RoomConflictError) {
      res.status(409).json({ message: error.message });
    } else next(error);
  };
  router.use("/rooms", errors);
  return router;
}
