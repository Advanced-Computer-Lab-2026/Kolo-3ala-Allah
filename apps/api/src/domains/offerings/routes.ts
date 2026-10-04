import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  createOfferingSchema,
  offeringParameterSchema,
  offeringTermQuerySchema,
} from "./contract.js";
import {
  DuplicateOfferingError,
  OfferingReferenceError,
  offeringService,
  type createOfferingService,
} from "./service.js";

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
  router.post("/offerings", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = createOfferingSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Invalid course offering data." });
      return;
    }
    try {
      res.status(201).json(await service.createOffering(parsed.data));
    } catch (error) {
      if (error instanceof OfferingReferenceError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (error instanceof DuplicateOfferingError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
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
