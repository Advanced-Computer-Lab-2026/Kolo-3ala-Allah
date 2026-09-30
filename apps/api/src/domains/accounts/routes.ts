import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getOwnProfile, getAllStudents } from "./service.js";
import { rosterQuerySchema } from "./contract.js";

export function accountsRouter(auth: Auth, profiles = { getOwnProfile, getAllStudents }) {
  const router = Router();
  router.get("/accounts/session", requireAuth(auth), (_req, res) => {
    const { id, name, email, role } = res.locals.user;
    res.json({ user: { id, name, email, role } });
  });
  router.get("/accounts/profile", requireAuth(auth), async (_req, res) => {
    res.json(await profiles.getOwnProfile(res.locals.user));
  });
  router.get("/accounts/students", requireAuth(auth), async (req, res) => {
    const { role } = res.locals.user;
    if (role !== "administrator" && role !== "coordinator") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    const parsed = rosterQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid query" });
      return;
    }
    const search = parsed.data.search ?? parsed.data.q;
    res.json(await profiles.getAllStudents(search ? { search } : undefined));
  });
  return router;
}
