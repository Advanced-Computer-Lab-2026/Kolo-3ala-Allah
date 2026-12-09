import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { clubService, ClubError } from "./service.js";
import { createClubSchema, clubIdSchema, assignClubHeadSchema } from "./contract.js";
import { ZodError } from "zod";

export function clubsRouter(auth: Auth) {
  const router = Router();
  router.use("/clubs", requireAuth(auth));
  router.get("/clubs/my", async (_req, res, next) => {
    try {
      res.json(await clubService.myClub(res.locals.user.id));
    } catch (e) {
      next(e);
    }
  });
  router.use("/clubs", (_req, res, next) =>
    res.locals.user.role === "administrator"
      ? next()
      : res.status(403).json({ message: "Administrator access required." }),
  );
  router.get("/clubs", async (_req, res, next) => {
    try {
      res.json(await clubService.list());
    } catch (e) {
      next(e);
    }
  });
  router.post("/clubs", async (req, res, next) => {
    try {
      res.status(201).json(await clubService.create(createClubSchema.parse(req.body)));
    } catch (e) {
      next(e);
    }
  });
  router.put("/clubs/:clubId/head", async (req, res, next) => {
    try {
      const { clubId } = clubIdSchema.parse(req.params);
      res.json(await clubService.assign(clubId, assignClubHeadSchema.parse(req.body)));
    } catch (e) {
      next(e);
    }
  });
  router.delete("/clubs/:clubId/head", async (req, res, next) => {
    try {
      const { clubId } = clubIdSchema.parse(req.params);
      res.json(await clubService.removeHead(clubId));
    } catch (e) {
      next(e);
    }
  });
  router.use(
    "/clubs",
    (error: unknown, _req: unknown, res: any, next: (error?: unknown) => void) => {
      if (error instanceof ZodError)
        res.status(400).json({ message: error.issues[0]?.message ?? "Invalid club request." });
      else if (error instanceof ClubError)
        res.status(error.status).json({ message: error.message });
      else next(error);
    },
  );
  return router;
}
