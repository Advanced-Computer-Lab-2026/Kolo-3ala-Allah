import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { offeringParameterSchema, offeringTermQuerySchema } from "./contract.js";
import { offeringService, type createOfferingService } from "./service.js";

export function offeringsRouter(
  auth: Auth,
  service: ReturnType<typeof createOfferingService> = offeringService,
) {
  const router = Router();
  router.use("/offerings", requireAuth(auth), (_req, res, next) => {
    if (res.locals.user.role !== "administrator") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    next();
  });
  router.get("/offerings", async (req, res) => {
    const parsed = offeringTermQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid academic term identifier." });
      return;
    }
    res.json(await service.listOfferingsForTerm(parsed.data.academicTermId));
  });
  router.get("/offerings/:offeringId", async (req, res) => {
    const parsed = offeringParameterSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid offering identifier." });
      return;
    }
    const offering = await service.getOfferingById(parsed.data.offeringId);
    if (!offering) {
      res.status(404).json({ message: "Course offering not found." });
      return;
    }
    res.json(offering);
  });
  return router;
}
