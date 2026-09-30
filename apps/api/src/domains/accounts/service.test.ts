import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountIdentity, StudentProfile } from "./model.js";
import { getOwnProfile, getAllStudents, getStudentDetails } from "./service.js";
import { roles } from "./policy.js";
import * as schedules from "../schedules/service.js";

afterEach(() => vi.restoreAllMocks());
const account = {
  id: "student-1",
  name: "Student Name",
  email: "student@student.guc.edu.eg",
  role: "advising-student" as const,
};

describe("own role-specific profiles", () => {
  it.each(roles.filter((role) => !role.endsWith("student")))(
    "returns only identity fields for %s",
    async (role) => {
      const find = vi.spyOn(StudentProfile, "findOne");
      const result = await getOwnProfile({ ...account, email: "staff@guc.edu.eg", role });
      expect(result).toEqual({
        id: account.id,
        fullName: account.name,
        email: "staff@guc.edu.eg",
        role,
        student: null,
      });
      expect(find).not.toHaveBeenCalled();
    },
  );
  it("queries only the session's student and current term, includes the assigned advisor", async () => {
    const find = vi.spyOn(StudentProfile, "findOne").mockReturnValue({
      lean: async () => ({
        studentId: "64-12345",
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: "probation",
        assignedAdvisorId: "507f1f77bcf86cd799439011",
        currentAcademicTermId: "term-1",
      }),
    } as unknown as ReturnType<typeof StudentProfile.findOne>);
    vi.spyOn(AccountIdentity, "findById").mockReturnValue({
      select: () => ({
        lean: async () => ({
          name: "Assigned Advisor",
          email: "advisor@guc.edu.eg",
          role: "advisor",
          active: true,
        }),
      }),
    } as unknown as ReturnType<typeof AccountIdentity.findById>);
    const summary = vi.spyOn(schedules, "getScheduleSummary").mockResolvedValue({
      status: "ready-for-student-review",
      blockingStep: null,
      updatedAt: "2026-09-30T09:00:00.000Z",
    });
    const result = await getOwnProfile(account);
    expect(find).toHaveBeenCalledWith({ userId: account.id });
    expect(summary).toHaveBeenCalledWith(account.id, account.role, "term-1");
    expect(result.student).toMatchObject({
      studentId: "64-12345",
      studentType: "advising-student",
      major: "CS",
      currentSemester: 5,
      academicStanding: "probation",
      assignedAdvisor: { fullName: "Assigned Advisor", email: "advisor@guc.edu.eg" },
      schedule: {
        status: "ready-for-student-review",
        blockingStep: null,
        updatedAt: "2026-09-30T09:00:00.000Z",
      },
    });
  });
  it.each(["normal-student", "advising-student"] as const)(
    "handles legacy %s accounts without inventing academic data",
    async (role) => {
      vi.spyOn(StudentProfile, "findOne").mockReturnValue({
        lean: async () => null,
      } as unknown as ReturnType<typeof StudentProfile.findOne>);
      const summary = vi.spyOn(schedules, "getScheduleSummary").mockResolvedValue({
        status: role === "normal-student" ? "not-assigned" : "not-started",
        blockingStep: null,
        updatedAt: null,
      });
      const result = await getOwnProfile({ ...account, role });
      expect(result.student).toMatchObject({
        studentType: role,
        studentId: null,
        assignedAdvisor: null,
        schedule: {
          status: role === "normal-student" ? "not-assigned" : "not-started",
          blockingStep: null,
          updatedAt: null,
        },
      });
      expect(summary).toHaveBeenCalledWith(account.id, role, null);
    },
  );
  it("validates provisioned academic fields", async () => {
    const profile = new StudentProfile({
      userId: "a",
      studentId: "invalid",
      faculty: "MET",
      currentSemester: 2.5,
      academicStanding: "made-up",
    });
    const error = await profile.validate().catch((failure: unknown) => failure);
    const errors = (error as { errors: Record<string, unknown> }).errors;
    expect(errors).toHaveProperty("studentId");
    expect(errors).toHaveProperty("currentSemester");
    expect(errors).toHaveProperty("academicStanding");
  });

  describe("getAllStudents roster retrieval and search", () => {
    function setupRosterMocks() {
      const student1Id = "507f1f77bcf86cd799439001";
      const student2Id = "507f1f77bcf86cd799439002";
      const student3Id = "507f1f77bcf86cd799439004";
      const student4Id = "507f1f77bcf86cd799439005";
      const student5Id = "507f1f77bcf86cd799439006";
      const student6Id = "507f1f77bcf86cd799439007";
      const advisorId = "507f1f77bcf86cd799439003";

      vi.spyOn(AccountIdentity, "find").mockImplementation((query) => {
        if (query && "role" in query) {
          return {
            lean: async () => [
              {
                _id: { toString: () => student1Id },
                name: "Omar Ahmed",
                email: "omar.ahmed@student.guc.edu.eg",
                role: "normal-student",
              },
              {
                _id: { toString: () => student2Id },
                name: "Mohamed Salah",
                email: "mohamed.salah@student.guc.edu.eg",
                role: "advising-student",
              },
              {
                _id: { toString: () => student3Id },
                name: "Mariam El-Sayed",
                email: "mariam.elsayed@student.guc.edu.eg",
                role: "normal-student",
              },
              {
                _id: { toString: () => student4Id },
                name: "Farida Hassan",
                email: "farida.hassan@student.guc.edu.eg",
                role: "advising-student",
              },
              {
                _id: { toString: () => student5Id },
                name: "Youssef Ibrahim",
                email: "youssef.ibrahim@student.guc.edu.eg",
                role: "normal-student",
              },
              {
                _id: { toString: () => student6Id },
                name: "Nour Mansour",
                email: "nour.mansour@student.guc.edu.eg",
                role: "advising-student",
              },
            ],
          } as unknown as ReturnType<typeof AccountIdentity.find>;
        }
        if (query && "_id" in query) {
          return {
            lean: async () => [
              {
                _id: { toString: () => advisorId },
                name: "Dr. Ayman Mostafa",
                email: "ayman.mostafa@guc.edu.eg",
                role: "advisor",
              },
            ],
          } as unknown as ReturnType<typeof AccountIdentity.find>;
        }
        return { lean: async () => [] } as unknown as ReturnType<typeof AccountIdentity.find>;
      });

      vi.spyOn(StudentProfile, "find").mockReturnValue({
        lean: async () => [
          {
            userId: student1Id,
            studentId: "64-18492",
            major: "CS",
            currentSemester: 4,
            academicStanding: "good-academic-standing",
            assignedAdvisorId: null,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student2Id,
            studentId: "64-20419",
            major: "DMET",
            currentSemester: 6,
            academicStanding: "probation",
            assignedAdvisorId: advisorId,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student3Id,
            studentId: "64-15201",
            major: "CS",
            currentSemester: 6,
            academicStanding: "good-academic-standing",
            assignedAdvisorId: null,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student4Id,
            studentId: "64-30114",
            major: "IET",
            currentSemester: 5,
            academicStanding: "probation",
            assignedAdvisorId: advisorId,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student5Id,
            studentId: "64-19823",
            major: "DMET",
            currentSemester: 4,
            academicStanding: "good-academic-standing",
            assignedAdvisorId: null,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student6Id,
            studentId: "64-27351",
            major: "CS",
            currentSemester: 8,
            academicStanding: "good-academic-standing",
            assignedAdvisorId: advisorId,
            currentAcademicTermId: "term-2026-fall",
          },
        ],
      } as unknown as ReturnType<typeof StudentProfile.find>);

      vi.spyOn(schedules, "getScheduleSummary").mockImplementation(async (userId, role) => {
        const statuses = {
          [student1Id]: "schedule-assigned",
          [student2Id]: "ready-for-student-review",
          [student3Id]: "schedule-assigned",
          [student4Id]: "change-request-pending",
          [student5Id]: "swap-request-open",
          [student6Id]: "draft",
        } as const;
        const blockingSteps: Record<string, string | null> = {
          [student4Id]: "Advisor Review",
          [student5Id]: "Peer Match",
          [student6Id]: "Coordinator Approval",
        };
        const status =
          statuses[userId as keyof typeof statuses] ??
          (role === "normal-student" ? "schedule-assigned" : "draft");
        return {
          status,
          blockingStep: blockingSteps[userId] ?? null,
          updatedAt: "2026-09-30T10:00:00.000Z",
        };
      });

      return { student1Id, student2Id, student3Id, student4Id, student5Id, student6Id, advisorId };
    }

    it("fetches normal and advising students with real profiles, advisors, and schedules", async () => {
      const { student1Id, student2Id, advisorId } = setupRosterMocks();

      const roster = await getAllStudents();

      expect(roster).toHaveLength(6);
      expect(roster[0]).toEqual({
        id: student1Id,
        fullName: "Omar Ahmed",
        email: "omar.ahmed@student.guc.edu.eg",
        studentType: "normal-student",
        studentId: "64-18492",
        major: "CS",
        currentSemester: 4,
        academicStanding: "good-academic-standing",
        assignedAdvisor: null,
        schedule: {
          status: "schedule-assigned",
          blockingStep: null,
          updatedAt: "2026-09-30T10:00:00.000Z",
        },
      });

      expect(roster[1]).toEqual({
        id: student2Id,
        fullName: "Mohamed Salah",
        email: "mohamed.salah@student.guc.edu.eg",
        studentType: "advising-student",
        studentId: "64-20419",
        major: "DMET",
        currentSemester: 6,
        academicStanding: "probation",
        assignedAdvisor: {
          id: advisorId,
          fullName: "Dr. Ayman Mostafa",
          email: "ayman.mostafa@guc.edu.eg",
        },
        schedule: {
          status: "ready-for-student-review",
          blockingStep: null,
          updatedAt: "2026-09-30T10:00:00.000Z",
        },
      });
    });

    it("searches students by student ID", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "64-18492" });
      expect(results).toHaveLength(1);
      expect(results[0]?.studentId).toBe("64-18492");
      expect(results[0]?.fullName).toBe("Omar Ahmed");

      const partial = await getAllStudents({ search: "20419" });
      expect(partial).toHaveLength(1);
      expect(partial[0]?.studentId).toBe("64-20419");
      expect(partial[0]?.fullName).toBe("Mohamed Salah");

      const withoutHyphen = await getAllStudents({ search: "6415201" });
      expect(withoutHyphen).toHaveLength(1);
      expect(withoutHyphen[0]?.studentId).toBe("64-15201");
      expect(withoutHyphen[0]?.fullName).toBe("Mariam El-Sayed");
    });

    it("searches students by full name case-insensitively", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "OMAR AHMED" });
      expect(results).toHaveLength(1);
      expect(results[0]?.fullName).toBe("Omar Ahmed");

      const bySalah = await getAllStudents({ search: "salah" });
      expect(bySalah).toHaveLength(1);
      expect(bySalah[0]?.fullName).toBe("Mohamed Salah");

      const byMariam = await getAllStudents({ search: "Mariam" });
      expect(byMariam).toHaveLength(1);
      expect(byMariam[0]?.fullName).toBe("Mariam El-Sayed");

      const byHassan = await getAllStudents({ search: "Hassan" });
      expect(byHassan).toHaveLength(1);
      expect(byHassan[0]?.fullName).toBe("Farida Hassan");
    });

    it("searches students by GUC email", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "omar.ahmed@student.guc.edu.eg" });
      expect(results).toHaveLength(1);
      expect(results[0]?.email).toBe("omar.ahmed@student.guc.edu.eg");

      const partial = await getAllStudents({ search: "mohamed.salah@" });
      expect(partial).toHaveLength(1);
      expect(partial[0]?.email).toBe("mohamed.salah@student.guc.edu.eg");

      const byHandle = await getAllStudents({ search: "youssef.ibrahim" });
      expect(byHandle).toHaveLength(1);
      expect(byHandle[0]?.email).toBe("youssef.ibrahim@student.guc.edu.eg");
    });

    it("returns multiple matching students when query matches multiple records", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "student.guc.edu.eg" });
      expect(results).toHaveLength(6);

      const byMansour = await getAllStudents({ search: "Mansour" });
      expect(byMansour).toHaveLength(1);
      expect(byMansour[0]?.fullName).toBe("Nour Mansour");
    });

    it("returns empty array when search query matches no student", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "nonexistent.student" });
      expect(results).toEqual([]);
    });

    it("returns all students when search query is whitespace or empty", async () => {
      setupRosterMocks();
      const resultsWhitespace = await getAllStudents({ search: "   " });
      expect(resultsWhitespace).toHaveLength(6);

      const resultsEmpty = await getAllStudents({ search: "" });
      expect(resultsEmpty).toHaveLength(6);
    });

    it("handles students with null studentId gracefully", async () => {
      const student1Id = "507f1f77bcf86cd799439001";
      vi.spyOn(AccountIdentity, "find").mockImplementation((query) => {
        if (query && "role" in query) {
          return {
            lean: async () => [
              {
                _id: { toString: () => student1Id },
                name: "Unassigned ID Student",
                email: "unassigned@student.guc.edu.eg",
                role: "normal-student",
              },
            ],
          } as unknown as ReturnType<typeof AccountIdentity.find>;
        }
        return { lean: async () => [] } as unknown as ReturnType<typeof AccountIdentity.find>;
      });

      vi.spyOn(StudentProfile, "find").mockReturnValue({
        lean: async () => [
          {
            userId: student1Id,
            studentId: null,
            major: null,
            currentSemester: null,
            assignedAdvisorId: null,
            currentAcademicTermId: null,
          },
        ],
      } as unknown as ReturnType<typeof StudentProfile.find>);

      vi.spyOn(schedules, "getScheduleSummary").mockImplementation(async () => ({
        status: "schedule-assigned",
        blockingStep: null,
        updatedAt: null,
      }));

      const byId = await getAllStudents({ search: "64-18492" });
      expect(byId).toEqual([]);

      const byName = await getAllStudents({ search: "Unassigned" });
      expect(byName).toHaveLength(1);
      expect(byName[0]?.fullName).toBe("Unassigned ID Student");

      const byEmail = await getAllStudents({ search: "unassigned@student" });
      expect(byEmail).toHaveLength(1);
      expect(byEmail[0]?.email).toBe("unassigned@student.guc.edu.eg");
    });

    it("searches with special characters safely without regex errors", async () => {
      setupRosterMocks();
      const resultsWithDots = await getAllStudents({ search: "student.guc.edu.eg" });
      expect(resultsWithDots).toHaveLength(6);

      const resultsWithSymbols = await getAllStudents({ search: "omar+test[0]" });
      expect(resultsWithSymbols).toEqual([]);
    });

    it("returns all matching students when multiple match the query", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "student.guc.edu.eg" });
      expect(results).toHaveLength(6);
      expect(results.map((s) => s.fullName)).toEqual([
        "Omar Ahmed",
        "Mohamed Salah",
        "Mariam El-Sayed",
        "Farida Hassan",
        "Youssef Ibrahim",
        "Nour Mansour",
      ]);
    });
  });

  describe("getStudentDetails student inspector", () => {
    const studentObjectId = "507f1f77bcf86cd799439011";
    const advisorObjectId = "507f1f77bcf86cd799439099";

    it("returns complete student details by user ObjectId", async () => {
      vi.spyOn(AccountIdentity, "findById").mockImplementation(((id: unknown) => {
        const idStr = id?.toString();
        const makeDoc = (data: unknown) => ({
          select: vi.fn().mockReturnValue({ lean: async () => data }),
          lean: async () => data,
        });
        if (idStr === studentObjectId) {
          return makeDoc({
            _id: { toString: () => studentObjectId },
            name: "Mariam El-Sayed",
            email: "mariam.elsayed@student.guc.edu.eg",
            role: "advising-student",
          });
        }
        if (idStr === advisorObjectId) {
          return makeDoc({
            _id: { toString: () => advisorObjectId },
            name: "Dr. Tamer",
            email: "tamer.advisor@guc.edu.eg",
            role: "advisor",
          });
        }
        return makeDoc(null);
      }) as unknown as typeof AccountIdentity.findById);

      vi.spyOn(StudentProfile, "findOne").mockReturnValue({
        lean: async () => ({
          userId: studentObjectId,
          studentId: "64-15201",
          faculty: "Media Engineering and Technology",
          major: "CS",
          currentSemester: 6,
          academicStanding: "probation",
          gpa: 1.94,
          studyGroup: "CS-G12",
          enrollmentStatus: "active",
          assignedAdvisorId: advisorObjectId,
          advisingReasons: ["Academic Probation (GPA 1.94)"],
          currentAcademicTermId: "term-2026-fall",
        }),
      } as unknown as ReturnType<typeof StudentProfile.findOne>);

      vi.spyOn(schedules, "getScheduleSummary").mockResolvedValue({
        status: "ready-for-student-review",
        blockingStep: null,
        updatedAt: "2026-09-30T12:00:00.000Z",
      });

      const details = await getStudentDetails(studentObjectId);

      expect(details).toEqual({
        id: studentObjectId,
        fullName: "Mariam El-Sayed",
        email: "mariam.elsayed@student.guc.edu.eg",
        studentType: "advising-student",
        studentId: "64-15201",
        faculty: "Media Engineering and Technology",
        major: "CS",
        currentSemester: 6,
        academicStanding: "probation",
        gpa: 1.94,
        studyGroup: "CS-G12",
        enrollmentStatus: "active",
        assignedAdvisor: {
          id: advisorObjectId,
          fullName: "Dr. Tamer",
          email: "tamer.advisor@guc.edu.eg",
        },
        advisingReasons: ["Academic Probation (GPA 1.94)"],
        schedule: {
          status: "ready-for-student-review",
          blockingStep: null,
          updatedAt: "2026-09-30T12:00:00.000Z",
        },
      });
    });

    it("returns student details by GUC student ID (e.g. 64-15201)", async () => {
      vi.spyOn(StudentProfile, "findOne").mockImplementation(((query: unknown) => {
        const q = query as { studentId?: string };
        if (q?.studentId === "64-15201") {
          return {
            lean: async () => ({
              userId: studentObjectId,
              studentId: "64-15201",
              faculty: "MET",
              major: "CS",
              currentSemester: 6,
              academicStanding: "good-academic-standing",
              gpa: 3.4,
              studyGroup: null,
              enrollmentStatus: "active",
              assignedAdvisorId: null,
              advisingReasons: [],
              currentAcademicTermId: null,
            }),
          };
        }
        return { lean: async () => null };
      }) as unknown as typeof StudentProfile.findOne);

      vi.spyOn(AccountIdentity, "findById").mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: async () => ({
            _id: { toString: () => studentObjectId },
            name: "Mariam El-Sayed",
            email: "mariam.elsayed@student.guc.edu.eg",
            role: "normal-student",
          }),
        }),
        lean: async () => ({
          _id: { toString: () => studentObjectId },
          name: "Mariam El-Sayed",
          email: "mariam.elsayed@student.guc.edu.eg",
          role: "normal-student",
        }),
      } as unknown as ReturnType<typeof AccountIdentity.findById>);

      vi.spyOn(schedules, "getScheduleSummary").mockResolvedValue({
        status: "schedule-assigned",
        blockingStep: null,
        updatedAt: null,
      });

      const details = await getStudentDetails("64-15201");
      expect(details).not.toBeNull();
      expect(details?.fullName).toBe("Mariam El-Sayed");
      expect(details?.studentId).toBe("64-15201");
      expect(details?.assignedAdvisor).toBeNull();
    });

    it("returns null if student is not found", async () => {
      vi.spyOn(AccountIdentity, "findById").mockReturnValue({
        select: vi.fn().mockReturnValue({ lean: async () => null }),
        lean: async () => null,
      } as unknown as ReturnType<typeof AccountIdentity.findById>);
      vi.spyOn(StudentProfile, "findOne").mockReturnValue({
        lean: async () => null,
      } as unknown as ReturnType<typeof StudentProfile.findOne>);

      const details = await getStudentDetails("nonexistent");
      expect(details).toBeNull();
    });

    it("returns null if requested user is not a student (e.g. staff)", async () => {
      vi.spyOn(AccountIdentity, "findById").mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: async () => ({
            _id: { toString: () => studentObjectId },
            name: "Dr. Advisor",
            email: "advisor@guc.edu.eg",
            role: "advisor",
          }),
        }),
        lean: async () => ({
          _id: { toString: () => studentObjectId },
          name: "Dr. Advisor",
          email: "advisor@guc.edu.eg",
          role: "advisor",
        }),
      } as unknown as ReturnType<typeof AccountIdentity.findById>);
      vi.spyOn(StudentProfile, "findOne").mockReturnValue({
        lean: async () => null,
      } as unknown as ReturnType<typeof StudentProfile.findOne>);

      const details = await getStudentDetails(studentObjectId);
      expect(details).toBeNull();
    });
  });
});
