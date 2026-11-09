import { Router } from "express";
import type { Auth } from "../../infrastructure/auth.js";
import { requireAuth } from "../../infrastructure/auth-middleware.js";
import { getAcademicHistory } from "./academic-history-service.js";
import {
  filterAdvisingStudents,
  getAdvisingStudentFilterOptions,
  getAdvisingStudents,
  getMandatoryCourseCandidates,
  getPendingMandatoryCourseRemovalRequests,
  searchAdvisingStudentRoster,
  submitMandatoryCourseRemovalRequest,
} from "./service.js";
import { getStudentDetails, isAdvisorAssignedToAdvisingStudent } from "../accounts/service.js";
import { advisingStudentsQuerySchema } from "./contract.js";

export function advisingRouter(
  auth: Auth,
  service: {
    getAdvisingStudents?: typeof getAdvisingStudents;
    searchAdvisingStudentRoster?: typeof searchAdvisingStudentRoster;
    filterAdvisingStudents?: typeof filterAdvisingStudents;
    getAdvisingStudentFilterOptions?: typeof getAdvisingStudentFilterOptions;
    getMandatoryCourseCandidates?: typeof getMandatoryCourseCandidates;
    getPendingMandatoryCourseRemovalRequests?: typeof getPendingMandatoryCourseRemovalRequests;
    submitMandatoryCourseRemovalRequest?: typeof submitMandatoryCourseRemovalRequest;
    getStudentDetails?: typeof getStudentDetails;
    isAdvisorAssignedToAdvisingStudent?: typeof isAdvisorAssignedToAdvisingStudent;
    getAcademicHistory?: typeof getAcademicHistory;
  } = {},
) {
  const resolvedService = {
    getAdvisingStudents: service.getAdvisingStudents ?? getAdvisingStudents,
    searchAdvisingStudentRoster: service.searchAdvisingStudentRoster ?? searchAdvisingStudentRoster,
    filterAdvisingStudents: service.filterAdvisingStudents ?? filterAdvisingStudents,
    getAdvisingStudentFilterOptions:
      service.getAdvisingStudentFilterOptions ?? getAdvisingStudentFilterOptions,
    getMandatoryCourseCandidates:
      service.getMandatoryCourseCandidates ?? getMandatoryCourseCandidates,
    getPendingMandatoryCourseRemovalRequests:
      service.getPendingMandatoryCourseRemovalRequests ?? getPendingMandatoryCourseRemovalRequests,
    submitMandatoryCourseRemovalRequest:
      service.submitMandatoryCourseRemovalRequest ?? submitMandatoryCourseRemovalRequest,
    getStudentDetails: service.getStudentDetails ?? getStudentDetails,
    isAdvisorAssignedToAdvisingStudent:
      service.isAdvisorAssignedToAdvisingStudent ?? isAdvisorAssignedToAdvisingStudent,
    getAcademicHistory: service.getAcademicHistory ?? getAcademicHistory,
  };

  const router = Router();

  router.get("/advising/academic-history/:id", requireAuth(auth), async (req, res) => {
    const actor = res.locals.user;
    const id = req.params.id;

    if (typeof id !== "string" || !id.trim()) {
      res.status(400).json({ message: "Student ID is required" });
      return;
    }

    if (
      actor.role !== "advisor" &&
      actor.role !== "coordinator" &&
      !(actor.role === "advising-student" && actor.id === id)
    ) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const history = await resolvedService.getAcademicHistory(id);

    if (!history) {
      res.status(404).json({ message: "Advising student not found" });
      return;
    }

    res.json(history);
  });

  router.get("/advising/students", requireAuth(auth), async (req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const parsed = advisingStudentsQuerySchema.safeParse(req.query);

    if (!parsed.success) {
      res.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Invalid advising student search.",
      });
      return;
    }

    const { q, ...filters } = parsed.data;
    const query = q?.trim();
    const filtered = Object.values(filters).some((value) => value !== undefined);

    res.json(
      filtered
        ? await resolvedService.filterAdvisingStudents({
            ...filters,
            ...(query ? { q: query } : {}),
          })
        : query
          ? await resolvedService.searchAdvisingStudentRoster(query)
          : await resolvedService.getAdvisingStudents(),
    );
  });

  router.get("/advising/student-filter-options", requireAuth(auth), async (_req, res) => {
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    res.json(await resolvedService.getAdvisingStudentFilterOptions());
  });

  router.get("/advising/students/:id", requireAuth(auth), async (req, res) => {
    // Only Advisors can access advising student details
    if (res.locals.user.role !== "advisor") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const id = req.params.id;

    if (typeof id !== "string" || !id.trim()) {
      res.status(400).json({ message: "Student ID is required" });
      return;
    }

    const student = await resolvedService.getStudentDetails(id);

    // Student must exist and must be an advising student
    if (!student || student.studentType !== "advising-student") {
      res.status(404).json({ message: "Advising student not found" });
      return;
    }

    res.json(student);
  });

  router.get(
    "/advising/students/:id/mandatory-course-candidates",
    requireAuth(auth),
    async (req, res) => {
      if (res.locals.user.role !== "advisor" && res.locals.user.role !== "coordinator") {
        res.status(403).json({ message: "Forbidden" });
        return;
      }

      const id = req.params.id;

      if (typeof id !== "string" || !id.trim()) {
        res.status(400).json({ message: "Student ID is required" });
        return;
      }

      const result = await resolvedService.getMandatoryCourseCandidates(id);

      if (!result) {
        res.status(404).json({ message: "Advising student not found" });
        return;
      }

      res.json(result);
    },
  );

  // REQ-64: Advisor submits a mandatory-course removal request.
  router.post(
    "/advising/students/:id/mandatory-course-removal-requests",
    requireAuth(auth),
    async (req, res) => {
      if (res.locals.user.role !== "advisor") {
        res.status(403).json({ message: "Forbidden" });
        return;
      }

      const id = req.params.id;

      if (typeof id !== "string" || !id.trim()) {
        res.status(400).json({ message: "Student ID is required" });
        return;
      }

      const { courseCode, reason } = req.body ?? {};

      if (
        typeof courseCode !== "string" ||
        !courseCode.trim() ||
        typeof reason !== "string" ||
        !reason.trim()
      ) {
        res.status(400).json({
          message: "Course code and removal reason are required",
        });
        return;
      }

      const student = await resolvedService.getStudentDetails(id);

      if (!student || student.studentType !== "advising-student") {
        res.status(404).json({ message: "Advising student not found" });
        return;
      }

      const assigned = await resolvedService.isAdvisorAssignedToAdvisingStudent(
        res.locals.user.id,
        id,
      );

      if (!assigned) {
        res.status(403).json({
          message: "This advising student is outside your permitted scope.",
        });
        return;
      }

      const request = await resolvedService.submitMandatoryCourseRemovalRequest(
        id,
        courseCode,
        reason,
      );

      res.status(201).json(request);
    },
  );

  // REQ-65: Coordinator views pending mandatory-course removal requests.
  router.get(
    "/advising/mandatory-course-removal-requests/pending",
    requireAuth(auth),
    async (_req, res) => {
      if (res.locals.user.role !== "coordinator") {
        res.status(403).json({ message: "Forbidden" });
        return;
      }

      const requests = await resolvedService.getPendingMandatoryCourseRemovalRequests();

      res.json(requests);
    },
  );

  return router;
}
