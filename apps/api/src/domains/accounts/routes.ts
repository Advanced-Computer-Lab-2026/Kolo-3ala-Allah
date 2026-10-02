import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getOwnProfile, getAllStudents, getStudentDetails } from "./service.js";
import { rosterQuerySchema } from "./contract.js";
import { canViewStudentRoster } from "./policy.js";

export function accountsRouter(
  auth: Auth,
  profiles: {
    getOwnProfile?: typeof getOwnProfile;
    getAllStudents?: typeof getAllStudents;
    getStudentDetails?: typeof getStudentDetails;
  } = {},
) {
  const resolvedProfiles = {
    getOwnProfile: profiles.getOwnProfile ?? getOwnProfile,
    getAllStudents: profiles.getAllStudents ?? getAllStudents,
    getStudentDetails: profiles.getStudentDetails ?? getStudentDetails,
  };
  const router = Router();
  router.use("/accounts/students", requireAuth(auth), (_req, res, next) => {
    if (!canViewStudentRoster(res.locals.user.role)) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  });
  router.get("/accounts/session", requireAuth(auth), (_req, res) => {
    const { id, name, email, role } = res.locals.user;
    res.json({ user: { id, name, email, role } });
  });
  router.get("/accounts/profile", requireAuth(auth), async (_req, res) => {
    res.json(await resolvedProfiles.getOwnProfile(res.locals.user));
  });
  router.get("/accounts/students", async (req, res) => {
    const parsed = rosterQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid query" });
      return;
    }
    const search = parsed.data.search ?? parsed.data.q;
    res.json(await resolvedProfiles.getAllStudents(search ? { search } : undefined));
  });
  router.get("/accounts/students/:id", async (req, res) => {
    const id = req.params.id;
    if (typeof id !== "string" || !id.trim()) {
      res.status(400).json({ message: "Student ID parameter is required" });
      return;
    }
    const student = await resolvedProfiles.getStudentDetails(id);
    if (!student) {
      res.status(404).json({ message: "Student not found" });
      return;
    }
    res.json(student);
  });
  return router;
}
