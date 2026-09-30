import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountIdentity, StudentProfile } from "./model.js";
import { getOwnProfile, getAllStudents } from "./service.js";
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
      const advisorId = "507f1f77bcf86cd799439003";

      vi.spyOn(AccountIdentity, "find").mockImplementation((query) => {
        if (query && "role" in query) {
          return {
            lean: async () => [
              {
                _id: { toString: () => student1Id },
                name: "Normal Student",
                email: "normal@student.guc.edu.eg",
                role: "normal-student",
              },
              {
                _id: { toString: () => student2Id },
                name: "Advising Student",
                email: "advising@student.guc.edu.eg",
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
                name: "Academic Advisor",
                email: "advisor@guc.edu.eg",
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
            studentId: "64-11111",
            major: "CS",
            currentSemester: 4,
            assignedAdvisorId: null,
            currentAcademicTermId: "term-2026-fall",
          },
          {
            userId: student2Id,
            studentId: "64-22222",
            major: "DMET",
            currentSemester: 6,
            assignedAdvisorId: advisorId,
            currentAcademicTermId: "term-2026-fall",
          },
        ],
      } as unknown as ReturnType<typeof StudentProfile.find>);

      vi.spyOn(schedules, "getScheduleSummary").mockImplementation(async (_userId, role) => ({
        status: role === "normal-student" ? "schedule-assigned" : "ready-for-student-review",
        blockingStep: null,
        updatedAt: "2026-09-30T10:00:00.000Z",
      }));

      return { student1Id, student2Id, advisorId };
    }

    it("fetches normal and advising students with profiles, advisors, and schedules", async () => {
      const { student1Id, student2Id, advisorId } = setupRosterMocks();

      const roster = await getAllStudents();

      expect(roster).toHaveLength(2);
      expect(roster[0]).toEqual({
        id: student1Id,
        fullName: "Normal Student",
        email: "normal@student.guc.edu.eg",
        studentType: "normal-student",
        studentId: "64-11111",
        major: "CS",
        currentSemester: 4,
        assignedAdvisor: null,
        schedule: {
          status: "schedule-assigned",
          blockingStep: null,
          updatedAt: "2026-09-30T10:00:00.000Z",
        },
      });

      expect(roster[1]).toEqual({
        id: student2Id,
        fullName: "Advising Student",
        email: "advising@student.guc.edu.eg",
        studentType: "advising-student",
        studentId: "64-22222",
        major: "DMET",
        currentSemester: 6,
        assignedAdvisor: {
          id: advisorId,
          fullName: "Academic Advisor",
          email: "advisor@guc.edu.eg",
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
      const results = await getAllStudents({ search: "64-11111" });
      expect(results).toHaveLength(1);
      expect(results[0]?.studentId).toBe("64-11111");

      const partial = await getAllStudents({ search: "22222" });
      expect(partial).toHaveLength(1);
      expect(partial[0]?.studentId).toBe("64-22222");

      const withoutHyphen = await getAllStudents({ search: "6411111" });
      expect(withoutHyphen).toHaveLength(1);
      expect(withoutHyphen[0]?.studentId).toBe("64-11111");
    });

    it("searches students by full name case-insensitively", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "NORMAL" });
      expect(results).toHaveLength(1);
      expect(results[0]?.fullName).toBe("Normal Student");

      const partial = await getAllStudents({ search: "advising" });
      expect(partial).toHaveLength(1);
      expect(partial[0]?.fullName).toBe("Advising Student");
    });

    it("searches students by GUC email", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "normal@student.guc.edu.eg" });
      expect(results).toHaveLength(1);
      expect(results[0]?.email).toBe("normal@student.guc.edu.eg");

      const partial = await getAllStudents({ search: "advising@" });
      expect(partial).toHaveLength(1);
      expect(partial[0]?.email).toBe("advising@student.guc.edu.eg");
    });

    it("returns empty array when search query matches no student", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "nonexistent" });
      expect(results).toEqual([]);
    });

    it("returns all students when search query is whitespace or empty", async () => {
      setupRosterMocks();
      const resultsWhitespace = await getAllStudents({ search: "   " });
      expect(resultsWhitespace).toHaveLength(2);

      const resultsEmpty = await getAllStudents({ search: "" });
      expect(resultsEmpty).toHaveLength(2);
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

      const byId = await getAllStudents({ search: "64-11111" });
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
      expect(resultsWithDots).toHaveLength(2);

      const resultsWithSymbols = await getAllStudents({ search: "normal+test[0]" });
      expect(resultsWithSymbols).toEqual([]);
    });

    it("returns all matching students when multiple match the query", async () => {
      setupRosterMocks();
      const results = await getAllStudents({ search: "Student" });
      expect(results).toHaveLength(2);
      expect(results.map((s) => s.fullName)).toEqual(["Normal Student", "Advising Student"]);
    });
  });
});
