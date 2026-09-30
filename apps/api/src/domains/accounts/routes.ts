import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getOwnProfile } from "./service.js";

export function accountsRouter(auth: Auth, profiles = { getOwnProfile }) {
  const router = Router();
  router.get("/accounts/session", requireAuth(auth), (_req, res) => {
    const { id, name, email, role } = res.locals.user;
    res.json({ user: { id, name, email, role } });
  });
  router.get("/accounts/profile", requireAuth(auth), async (_req, res) => {
    res.json(await profiles.getOwnProfile(res.locals.user));
  });
  return router;
}
