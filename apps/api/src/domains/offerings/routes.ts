import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  createOfferingSchema,
  duplicateOfferingsSchema,
  offeringParameterSchema,
  offeringPublicationSchema,
  offeringSlotParameterSchema,
  offeringTermQuerySchema,
  updateOfferingSchema,
} from "./contract.js";
import {
  DuplicateOfferingError,
  OfferingHasAssignmentsError,
  InvalidOfferingError,
  OfferingChangedError,
  OfferingPublicationBlockedError,
  OfferingReferenceError,
  OfferingSlotNotFoundError,
  OfferingScheduleConflictError,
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
      if (error instanceof InvalidOfferingError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (error instanceof OfferingReferenceError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (error instanceof OfferingScheduleConflictError) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof DuplicateOfferingError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.post("/offerings/duplications", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = duplicateOfferingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Invalid duplication request." });
      return;
    }
    try {
      res.json(await service.duplicateOfferings(parsed.data));
    } catch (error) {
      if (error instanceof InvalidOfferingError || error instanceof OfferingReferenceError) {
        res.status(400).json({ message: error.message });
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
  router.patch("/offerings/:offeringId", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = offeringParameterSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid offering identifier." });
      return;
    }
    const parsed = updateOfferingSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Invalid offering data." });
      return;
    }
    try {
      const offering = await service.updateOffering(params.data.offeringId, parsed.data);
      if (!offering) {
        res.status(404).json({ message: "Course offering not found." });
        return;
      }
      res.json(offering);
    } catch (error) {
      if (error instanceof InvalidOfferingError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (
        error instanceof OfferingChangedError ||
        error instanceof OfferingScheduleConflictError ||
        error instanceof OfferingHasAssignmentsError
      ) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.patch("/offerings/:offeringId/publication", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = offeringParameterSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid offering identifier." });
      return;
    }
    const parsed = offeringPublicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Invalid publication state." });
      return;
    }
    try {
      const offering = await service.setOfferingPublication(
        params.data.offeringId,
        parsed.data.published,
      );
      if (!offering) {
        res.status(404).json({ message: "Course offering not found." });
        return;
      }
      res.json(offering);
    } catch (error) {
      if (
        error instanceof OfferingPublicationBlockedError ||
        error instanceof OfferingChangedError
      ) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.delete("/offerings/:offeringId", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = offeringParameterSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid offering identifier." });
      return;
    }
    try {
      const deleted = await service.deleteOffering(params.data.offeringId);
      if (!deleted) {
        res.status(404).json({ message: "Course offering not found." });
        return;
      }
      res.sendStatus(204);
    } catch (error) {
      if (error instanceof OfferingHasAssignmentsError) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof OfferingChangedError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  router.delete("/offerings/:offeringId/slots/:slotId", async (req, res) => {
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = offeringSlotParameterSchema.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ message: "Invalid offering or slot identifier." });
      return;
    }
    try {
      const offering = await service.deleteOfferingSlot(params.data.offeringId, params.data.slotId);
      if (!offering) {
        res.status(404).json({ message: "Course offering not found." });
        return;
      }
      res.json(offering);
    } catch (error) {
      if (error instanceof OfferingSlotNotFoundError) {
        res.status(404).json({ message: error.message });
        return;
      }
      if (error instanceof OfferingHasAssignmentsError || error instanceof OfferingChangedError) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof InvalidOfferingError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (error instanceof OfferingScheduleConflictError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });
  return router;
}
