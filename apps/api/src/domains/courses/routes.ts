import { Router, type Request, type Response } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import {
  courseImportPreviewRequestSchema,
  courseImportRequestSchema,
  courseParameterSchema,
  createCourseSchema,
  updateCourseSchema,
} from "./contract.js";
import {
  commitCourseImport,
  courseCsvTemplate,
  ImportRequestError,
  previewCourseImport,
} from "./import-service.js";
import {
  CourseChangedError,
  CourseCodeInUseError,
  CourseCodeReferencedError,
  CourseInUseError,
  CourseReferencedError,
  CourseNotFoundError,
  DuplicateCourseError,
  InvalidCourseError,
  courseService,
  type createCourseService,
} from "./service.js";

export function coursesRouter(
  auth: Auth,
  service: ReturnType<typeof createCourseService> = courseService,
) {
  const router = Router();

  router.use("/courses", requireAuth(auth));

  const allowImport = (req: Request, res: Response) => {
    if (res.locals.user.role !== "administrator") {
      res.status(403).json({ message: "Only administrators can import courses." });
      return false;
    }
    if (req.method !== "GET" && !isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return false;
    }
    return true;
  };

  router.get("/courses/import/template", (req, res) => {
    if (!allowImport(req, res)) return;
    res.set("Content-Disposition", 'attachment; filename="course-import-template.csv"');
    res.type("text/csv").send(courseCsvTemplate);
  });

  router.post("/courses/import/preview", async (req, res) => {
    if (!allowImport(req, res)) return;
    const parsed = courseImportPreviewRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Provide CSV text." });
      return;
    }
    try {
      res.json(await previewCourseImport(parsed.data.csv, res.locals.user.id));
    } catch (error) {
      if (error instanceof ImportRequestError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      throw error;
    }
  });

  router.post("/courses/import", async (req, res) => {
    if (!allowImport(req, res)) return;
    const parsed = courseImportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Provide CSV text and a valid preview token." });
      return;
    }
    try {
      res.json(
        await commitCourseImport(parsed.data.csv, parsed.data.previewToken, res.locals.user.id),
      );
    } catch (error) {
      if (error instanceof ImportRequestError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        res
          .status(409)
          .json({ message: "A course code was added concurrently. Preview the file again." });
        return;
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === 20) {
        res.status(503).json({
          message:
            "Transactional imports are unavailable on this MongoDB deployment; no courses were imported.",
        });
        return;
      }
      if (
        typeof error === "object" &&
        error !== null &&
        "hasErrorLabel" in error &&
        typeof error.hasErrorLabel === "function" &&
        error.hasErrorLabel("TransientTransactionError")
      ) {
        res
          .status(409)
          .json({ message: "The catalogue changed during import. Preview the file again." });
        return;
      }
      throw error;
    }
  });

  router.post("/courses", async (req, res) => {
    if (res.locals.user.role !== "administrator") {
      res
        .status(403)
        .json({ message: "Only administrators can create courses in the course catalogue." });
      return;
    }
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = createCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid course data." });
      return;
    }
    try {
      const created = await service.createCourse(parsed.data);
      res.status(201).json(created);
    } catch (error) {
      if (error instanceof DuplicateCourseError) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof InvalidCourseError) {
        res.status(400).json({ message: error.message });
        return;
      }
      throw error;
    }
  });

  router.get("/courses", async (req, res) => {
    const courseType = typeof req.query.type === "string" ? req.query.type : undefined;
    const offeringSeason = typeof req.query.season === "string" ? req.query.season : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    const courses = await service.listCourses({ courseType, offeringSeason, search });
    res.json(courses);
  });

  router.patch("/courses/:courseId", async (req, res) => {
    if (res.locals.user.role !== "administrator") {
      res
        .status(403)
        .json({ message: "Only administrators can update courses in the course catalogue." });
      return;
    }
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const params = courseParameterSchema.safeParse(req.params);
    if (!params.success) {
      res
        .status(400)
        .json({ message: params.error.issues[0]?.message ?? "Invalid course identifier." });
      return;
    }
    const parsed = updateCourseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message ?? "Invalid course data." });
      return;
    }
    try {
      res.json(await service.updateCourse(params.data.courseId, parsed.data));
    } catch (error) {
      if (error instanceof CourseNotFoundError) {
        res.status(404).json({ message: error.message });
        return;
      }
      if (error instanceof InvalidCourseError) {
        res.status(400).json({ message: error.message });
        return;
      }
      if (
        error instanceof DuplicateCourseError ||
        error instanceof CourseCodeInUseError ||
        error instanceof CourseCodeReferencedError ||
        error instanceof CourseChangedError
      ) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });

  router.delete("/courses/:courseId", async (req, res) => {
    if (res.locals.user.role !== "administrator") {
      res
        .status(403)
        .json({ message: "Only administrators can delete courses from the course catalogue." });
      return;
    }
    if (!isTrustedRequestOrigin(req.get("origin"))) {
      res.status(403).json({ message: "Untrusted request origin." });
      return;
    }
    const parsed = courseParameterSchema.safeParse(req.params);
    if (!parsed.success) {
      res
        .status(400)
        .json({ message: parsed.error.issues[0]?.message ?? "Invalid course identifier." });
      return;
    }
    try {
      await service.deleteCourse(parsed.data.courseId);
      res.sendStatus(204);
    } catch (error) {
      if (error instanceof CourseNotFoundError) {
        res.status(404).json({ message: error.message });
        return;
      }
      if (error instanceof CourseInUseError) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof CourseReferencedError) {
        res.status(409).json({ message: error.message });
        return;
      }
      throw error;
    }
  });

  return router;
}
