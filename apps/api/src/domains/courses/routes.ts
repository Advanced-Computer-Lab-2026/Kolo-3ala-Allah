import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { isTrustedRequestOrigin } from "../../infrastructure/request-origin.js";
import { courseParameterSchema, createCourseSchema, updateCourseSchema } from "./contract.js";
import {
  CourseChangedError,
  CourseCodeInUseError,
  CourseCodeReferencedError,
  CourseInUseError,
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
      throw error;
    }
  });

  return router;
}
