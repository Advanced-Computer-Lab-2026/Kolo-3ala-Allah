import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getRoomFacilities } from "./facilities-service.js";

export function roomFacilitiesRouter(auth: Auth, read = getRoomFacilities) {
  const router = Router();
  router.get("/rooms/facilities", requireAuth(auth), async (_req, res) => {
    if (
      !["normal-student", "advising-student", "advisor", "administrator", "coordinator"].includes(
        res.locals.user.role,
      )
    ) {
      res.status(403).json({ message: "Room facility access required." });
      return;
    }
    res.json(await read());
  });
  return router;
}
