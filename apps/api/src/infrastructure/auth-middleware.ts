import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import type { Auth } from "./auth.js";
import { canAuthenticate } from "../domains/accounts/policy.js";

export function requireAuth(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    try {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session || !canAuthenticate(session.user)) {
        res.status(401).json({ message: "Authentication required." });
        return;
      }
      res.locals.user = session.user;
      res.locals.authSessionId = session.session?.id;
      next();
    } catch (error) {
      next(error);
    }
  };
}
