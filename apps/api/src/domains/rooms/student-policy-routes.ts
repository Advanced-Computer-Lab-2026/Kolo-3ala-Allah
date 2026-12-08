import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { roomService } from "./service.js";
import { studentRoomPolicySchema } from "./student-policy-contract.js";

export async function getStudentRoomPolicy() {
  const policy = await roomService.getPolicy();
  return studentRoomPolicySchema.parse({
    incrementMinutes: policy.incrementMinutes,
    maxDurationMinutes: policy.maxDurationMinutes,
    advanceDays: policy.advanceDays,
    maxUpcomingBookings: policy.maxUpcomingBookings,
  });
}
export function studentRoomPolicyRouter(auth: Auth, readPolicy = getStudentRoomPolicy) {
  const router = Router();
  router.get("/rooms/booking-policy", requireAuth(auth), async (_req, res) => {
    if (!["normal-student", "advising-student", "advisor"].includes(res.locals.user.role)) {
      res.status(403).json({ message: "Student or advisor access required." });
      return;
    }
    res.json(await readPolicy());
  });
  return router;
}
