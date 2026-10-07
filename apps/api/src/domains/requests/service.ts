import { getScheduleStudent, type CurrentAccount } from "../accounts/service.js";
import { getAcademicTerm } from "../terms/service.js";
import { getEligibleDestinationGroups } from "../schedules/service.js";
import { StudentSchedule } from "../schedules/model.js";
import type { SwapDestinationsView } from "./contract.js";

export class SwapDestinationError extends Error {
  constructor(
    public readonly status: 400 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

export function createRequestsService(
  deps = {
    getStudent: getScheduleStudent,
    getTerm: getAcademicTerm,
    getStudentSchedule: async (studentUserId: string, academicTermId: string) =>
      StudentSchedule.findOne({ studentUserId, academicTermId }).lean(),
    getEligibleDestinationGroups,
  },
) {
  return {
    async getSwapDestinations(
      caller: CurrentAccount,
      targetStudentId?: string,
    ): Promise<SwapDestinationsView> {
      const isNormalStudent = caller.role === "normal-student";
      const isStaff = ["coordinator", "administrator"].includes(caller.role);

      if (!isNormalStudent && !isStaff) {
        throw new SwapDestinationError(
          403,
          "Only normal students may view eligible whole-schedule swap destination groups.",
        );
      }

      if (caller.role.endsWith("student") && targetStudentId && targetStudentId !== caller.id) {
        throw new SwapDestinationError(403, "You may view only your own swap destinations.");
      }

      const studentId = isStaff ? (targetStudentId ?? caller.id) : caller.id;

      const student = await deps.getStudent(studentId);
      if (!student) {
        throw new SwapDestinationError(404, "Student not found.");
      }

      if (student.studentType !== "normal-student") {
        throw new SwapDestinationError(
          403,
          "Whole-schedule swap is only available for normal students.",
        );
      }

      if (!student.currentAcademicTermId) {
        return {
          student: {
            id: student.id,
            fullName: student.fullName,
            studentId: student.studentId,
            studentType: "normal-student",
            currentGroupNumber: null,
            registeredCourseCodes: [],
          },
          term: null,
          destinationGroups: [],
        };
      }

      const termId = student.currentAcademicTermId;
      const [term, currentSchedule] = await Promise.all([
        deps.getTerm(termId),
        deps.getStudentSchedule(student.id, termId),
      ]);

      if (!term) {
        throw new SwapDestinationError(404, "Academic term not found.");
      }

      const registeredCourseCodes = currentSchedule
        ? [...new Set(currentSchedule.assignments.map((a) => a.courseCode))].sort()
        : [];
      const currentGroupNumber = currentSchedule?.groupNumber ?? null;

      const destinationGroups = currentSchedule
        ? await deps.getEligibleDestinationGroups(termId, currentGroupNumber, registeredCourseCodes)
        : [];

      return {
        student: {
          id: student.id,
          fullName: student.fullName,
          studentId: student.studentId,
          studentType: "normal-student",
          currentGroupNumber,
          registeredCourseCodes,
        },
        term: {
          id: termId,
          name: term.name,
          academicYear: term.academicYear,
          season: term.season,
          timezone: "Africa/Cairo",
          swapDeadline: term.swapDeadline.toISOString(),
        },
        destinationGroups,
      };
    },
  };
}

export const requestsService = createRequestsService();
