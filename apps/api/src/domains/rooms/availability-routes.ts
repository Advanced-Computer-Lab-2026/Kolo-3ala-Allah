import { Router } from "express";
import { ZodError } from "zod";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { roomAvailabilityQuerySchema } from "./availability-contract.js";
import {
  roomAvailabilityService,
  type createRoomAvailabilityService,
} from "./availability-service.js";
import { InvalidRoomError } from "./service.js";

export function roomAvailabilityRouter(
  auth: Auth,
  service: Pick<
    ReturnType<typeof createRoomAvailabilityService>,
    "findAvailability"
  > = roomAvailabilityService,
) {
  const router = Router();
  router.get("/rooms/availability", requireAuth(auth), async (req, res, next) => {
    if (!["normal-student", "advising-student", "advisor"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Student or advisor role required." });
      return;
    }
    try {
      res.json(await service.findAvailability(roomAvailabilityQuerySchema.parse(req.query)));
    } catch (error) {
      if (error instanceof ZodError || error instanceof InvalidRoomError)
        res.status(400).json({
          message:
            error instanceof ZodError
              ? (error.issues[0]?.message ?? "Invalid availability query.")
              : error.message,
        });
      else next(error);
    }
  });
  return router;
}
