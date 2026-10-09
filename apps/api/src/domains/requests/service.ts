import { Types } from "mongoose";
import { getScheduleStudent, getStudentProfile, type CurrentAccount } from "../accounts/service.js";
import { calendarService } from "../schedules/calendar-service.js";
import { getEligibleDestinationGroups } from "../schedules/service.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { SwapRequest } from "./model.js";
import type { CreateSwapRequest, SwapRequestView } from "./contract.js";
import { StudentSchedule } from "../schedules/model.js";

export class SwapDestinationError extends Error {
  constructor(
    public readonly status: 400 | 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

export class SwapRequestError extends Error {
  constructor(
    public readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

type CreateSwapRequestRecord = {
  requester: Types.ObjectId;
  academicTermId: string;
  currentGroup: string;
  currentSchedule: SwapRequestView["currentSchedule"];
  desiredGroups: string[];
  status: "Open";
};

const defaultDependencies = {
  getStudent: getScheduleStudent,
  getStudentProfile,
  getTerm: getAcademicTerm,
  getStudentSchedule: async (studentUserId: string, academicTermId: string) =>
    StudentSchedule.findOne({ studentUserId, academicTermId }).lean(),
  getWeeklySchedule: (caller: CurrentAccount) =>
    calendarService.getWeeklySchedule(caller, caller.id),
  getEligibleDestinationGroups,
  findOpenSwapRequest: async (requester: Types.ObjectId) =>
    Boolean(await SwapRequest.exists({ requester, status: "Open" })),
  createSwapRequest: async (input: CreateSwapRequestRecord): Promise<SwapRequestView> => {
    const request = await SwapRequest.create(input);
    return {
      id: request._id.toString(),
      academicTermId: request.academicTermId,
      currentGroup: request.currentGroup,
      currentSchedule: request.currentSchedule as unknown as SwapRequestView["currentSchedule"],
      desiredGroups: [...request.desiredGroups],
      status: request.status as SwapRequestView["status"],
    };
  },
  now: () => new Date(),
};

function isDuplicateKey(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export function createRequestsService(overrides: Partial<typeof defaultDependencies> = {}) {
  const deps = { ...defaultDependencies, ...overrides };

  return {
    async getSwapDestinations(
      caller: CurrentAccount,
      targetStudentId?: string,
    ): Promise<import("./contract.js").SwapDestinationsView> {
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

    async createSwapRequest(
      caller: CurrentAccount,
      input: CreateSwapRequest,
    ): Promise<SwapRequestView> {
      if (caller.role !== "normal-student") {
        throw new SwapRequestError(
          403,
          "Only normal students may submit whole-schedule swap requests.",
        );
      }

      const student = await deps.getStudent(caller.id);
      if (!student) throw new SwapRequestError(404, "Student profile not found.");
      if (student.studentType !== "normal-student") {
        throw new SwapRequestError(
          403,
          "Whole-schedule swap is only available for normal students.",
        );
      }

      const profile = await deps.getStudentProfile(caller.id);
      if (!profile?._id) throw new SwapRequestError(404, "Student profile not found.");

      if (await deps.findOpenSwapRequest(profile._id)) {
        throw new SwapRequestError(409, "You already have an active whole-schedule swap request.");
      }

      const weeklySchedule = await deps.getWeeklySchedule(caller);
      const schedule = weeklySchedule.schedule;
      if (
        weeklySchedule.availability !== "available" ||
        !schedule ||
        schedule.kind !== "standard" ||
        schedule.stage !== "processed" ||
        !schedule.groupNumber
      ) {
        throw new SwapRequestError(
          400,
          "Your current standard schedule must be processed before requesting a swap.",
        );
      }

      if (student.currentAcademicTermId !== schedule.term.id) {
        throw new SwapRequestError(400, "Your current schedule does not match your active term.");
      }

      const term = await deps.getTerm(schedule.term.id);
      if (!term) throw new SwapRequestError(404, "Academic term not found.");
      if (!isBeforeTermDeadline(term, "normal-student-schedule-swap", deps.now())) {
        throw new SwapRequestError(
          403,
          "The whole-schedule swap deadline for this term has passed.",
        );
      }

      const registeredCourseCodes = [
        ...new Set(schedule.sessions.map((session) => session.courseCode)),
      ].sort();
      const eligibleGroups = await deps.getEligibleDestinationGroups(
        schedule.term.id,
        schedule.groupNumber,
        registeredCourseCodes,
      );
      const eligibleGroupNumbers = new Set(eligibleGroups.map((group) => group.groupNumber));
      if (!input.desiredGroups.every((groupNumber) => eligibleGroupNumbers.has(groupNumber))) {
        throw new SwapRequestError(400, "Select only currently eligible destination groups.");
      }

      // Recheck after schedule validation; the model's partial unique index also closes races.
      if (await deps.findOpenSwapRequest(profile._id)) {
        throw new SwapRequestError(409, "You already have an active whole-schedule swap request.");
      }

      if (!isBeforeTermDeadline(term, "normal-student-schedule-swap", deps.now())) {
        throw new SwapRequestError(
          403,
          "The whole-schedule swap deadline for this term has passed.",
        );
      }

      const request: CreateSwapRequestRecord = {
        requester: profile._id,
        academicTermId: schedule.term.id,
        currentGroup: schedule.groupNumber,
        currentSchedule: {
          scheduleId: schedule.id,
          revision: schedule.revision,
          sessions: schedule.sessions.map((session) => ({ ...session })),
          daysOff: [...schedule.daysOff],
        },
        desiredGroups: [...input.desiredGroups],
        status: "Open",
      };

      try {
        return await deps.createSwapRequest(request);
      } catch (error) {
        if (isDuplicateKey(error)) {
          throw new SwapRequestError(
            409,
            "You already have an active whole-schedule swap request.",
          );
        }
        throw error;
      }
    },
  };
}

export const requestsService = createRequestsService();
