import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { transcriptStudentParameterSchema, yearQuerySchema } from "./contract.js";
import { createTranscriptService, transcriptService, TranscriptAccessError } from "./service.js";

export function transcriptsRouter(
  auth: Auth,
  service: ReturnType<typeof createTranscriptService> = transcriptService,
) {
  const router = Router();
  router.use("/transcripts", requireAuth(auth));

  router.get("/transcripts/me/academic-years", async (_req, res) => {
    res.json(await service.listAcademicYears(res.locals.user, res.locals.user.id));
  });
  router.get("/transcripts/me/pdf", async (req, res) => {
    const parsed = yearQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid academic year." });
      return;
    }
    const pdf = await service.getTranscriptPdf(
      res.locals.user,
      res.locals.user.id,
      parsed.data.academicYear,
    );
    const filename = `transcript-${parsed.data.academicYear.replace("/", "-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdf);
  });
  router.get("/transcripts/me", async (req, res) => {
    const parsed = yearQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid academic year." });
      return;
    }
    if (req.query.format === "pdf") {
      const pdf = await service.getTranscriptPdf(
        res.locals.user,
        res.locals.user.id,
        parsed.data.academicYear,
      );
      const filename = `transcript-${parsed.data.academicYear.replace("/", "-")}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(pdf);
      return;
    }
    res.json(
      await service.getTranscript(res.locals.user, res.locals.user.id, parsed.data.academicYear),
    );
  });
  router.get("/transcripts/students/:studentId/academic-years", async (req, res) => {
    const parsed = transcriptStudentParameterSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ message: "Invalid student identifier." });
      return;
    }
    res.json(await service.listAcademicYears(res.locals.user, parsed.data.studentId));
  });
  router.get("/transcripts/students/:studentId/pdf", async (req, res) => {
    const student = transcriptStudentParameterSchema.safeParse(req.params);
    const year = yearQuerySchema.safeParse(req.query);
    if (!student.success || !year.success) {
      res.status(400).json({ message: "Invalid student identifier or academic year." });
      return;
    }
    const pdf = await service.getTranscriptPdf(
      res.locals.user,
      student.data.studentId,
      year.data.academicYear,
    );
    const filename = `transcript-${student.data.studentId}-${year.data.academicYear.replace("/", "-")}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(pdf);
  });
  router.get("/transcripts/students/:studentId", async (req, res) => {
    const student = transcriptStudentParameterSchema.safeParse(req.params);
    const year = yearQuerySchema.safeParse(req.query);
    if (!student.success || !year.success) {
      res.status(400).json({ message: "Invalid student identifier or academic year." });
      return;
    }
    if (req.query.format === "pdf") {
      const pdf = await service.getTranscriptPdf(
        res.locals.user,
        student.data.studentId,
        year.data.academicYear,
      );
      const filename = `transcript-${student.data.studentId}-${year.data.academicYear.replace("/", "-")}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(pdf);
      return;
    }
    res.json(
      await service.getTranscript(res.locals.user, student.data.studentId, year.data.academicYear),
    );
  });
  router.use(
    (
      error: unknown,
      _req: import("express").Request,
      res: import("express").Response,
      next: import("express").NextFunction,
    ) => {
      if (error instanceof TranscriptAccessError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      next(error);
    },
  );
  return router;
}
