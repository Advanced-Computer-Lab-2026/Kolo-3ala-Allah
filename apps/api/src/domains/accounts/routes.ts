import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";

export function accountsRouter(auth: Auth) {
  const router = Router();
  router.get("/accounts/session", requireAuth(auth), (_req, res) => {
    const { id, name, email, role } = res.locals.user;
    res.json({ user: { id, name, email, role } });
  });
  return router;
}
