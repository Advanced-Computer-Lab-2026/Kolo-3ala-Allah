import { Types } from "mongoose";
import { getScheduleStudent, getStudentProfile, type CurrentAccount } from "../accounts/service.js";
import { calendarService } from "../schedules/calendar-service.js";
import { getEligibleDestinationGroups, getStoredStudentSchedule } from "../schedules/service.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { SwapRequest } from "./model.js";
import {
  swapRequestStatusSchema,
  type CreateSwapRequest,
  type MySwapRequestView,
  type SwapRequestView,
  type WithdrawSwapRequestView,
} from "./contract.js";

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
  currentGroupTemplateId: Types.ObjectId | null;
  currentSchedule: SwapRequestView["currentSchedule"];
  desiredGroups: string[];
  desiredGroupTemplateIds: Types.ObjectId[];
  status: "Open";
};

type PopulatedGroupTemplate = {
  _id: Types.ObjectId;
  academicTermId: string;
  major: string;
  semester: number;
  groupNumber: string;
  assignments: { courseCode: string; slotIds: string[] }[];
};

type RequestScheduleSnapshot = {
  sessions: (Omit<SwapRequestView["currentSchedule"]["sessions"][number], "instructor"> & {
    instructor?: string | null;
  })[];
  daysOff: number[];
};

function asTemplateObjectId(value: string | null | undefined) {
  return value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : null;
}

const defaultDependencies = {
  getStudent: getScheduleStudent,
  getStudentProfile,
  getTerm: getAcademicTerm,
  getStudentSchedule: getStoredStudentSchedule,
  getGroupSchedules: (termId: string, courseCodes: readonly string[]) =>
    getEligibleDestinationGroups(termId, null, courseCodes),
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
    async withdrawSwapRequest(
      caller: CurrentAccount,
      requestId: string,
    ): Promise<WithdrawSwapRequestView> {
      if (caller.role !== "normal-student") {
        throw new SwapRequestError(403, "Only normal students may withdraw their swap requests.");
      }
      if (!Types.ObjectId.isValid(requestId) || !/^[a-f\d]{24}$/i.test(requestId)) {
        throw new SwapRequestError(400, "Invalid swap request identifier.");
      }

      const profile = await deps.getStudentProfile(caller.id);
      if (!profile?._id || !Types.ObjectId.isValid(profile._id.toString())) {
        throw new SwapRequestError(404, "Student profile not found.");
      }

      const objectId = new Types.ObjectId(requestId);
      const requesterId = new Types.ObjectId(profile._id.toString());
      const ownedRequest = await SwapRequest.findOne({ _id: objectId, requester: requesterId })
        .select("status")
        .lean();

      if (!ownedRequest) {
        throw new SwapRequestError(404, "Swap request not found.");
      }
      if (ownedRequest.status !== "Open") {
        throw new SwapRequestError(409, "Only open swap requests can be withdrawn.");
      }

      // Keep ownership and status in the write filter so a concurrent status change cannot be overwritten.
      const withdrawnRequest = await SwapRequest.findOneAndUpdate(
        { _id: objectId, requester: requesterId, status: "Open" },
        { $set: { status: "Withdrawn" } },
        { new: true, runValidators: true },
      )
        .select("_id status")
        .lean();

      if (!withdrawnRequest) {
        throw new SwapRequestError(409, "Only open swap requests can be withdrawn.");
      }

      return { id: withdrawnRequest._id.toString(), status: "Withdrawn" };
    },

    async getMySwapRequests(caller: CurrentAccount): Promise<MySwapRequestView[]> {
      if (caller.role !== "normal-student") {
        throw new SwapRequestError(403, "Only normal students may view their swap requests.");
      }

      const profile = await deps.getStudentProfile(caller.id);
      if (!profile?._id || !Types.ObjectId.isValid(profile._id.toString())) {
        throw new SwapRequestError(404, "Student profile not found.");
      }

      // requester is a BSON ObjectId ref to StudentProfile; cast explicitly before querying.
      const requesterId = new Types.ObjectId(profile._id.toString());
      const requests = await SwapRequest.find({ requester: requesterId })
        .sort({ createdAt: -1, _id: -1 })
        .populate<{ currentGroupTemplateId: PopulatedGroupTemplate | null }>(
          "currentGroupTemplateId",
          "academicTermId major semester groupNumber assignments",
        )
        .populate<{ desiredGroupTemplateIds: PopulatedGroupTemplate[] }>(
          "desiredGroupTemplateIds",
          "academicTermId major semester groupNumber assignments",
        )
        .lean();

      return Promise.all(
        requests.map(async (request) => {
          const courseCodes = [
            ...new Set(request.currentSchedule.sessions.map((session) => session.courseCode)),
          ].sort();
          const availableGroupSchedules = courseCodes.length
            ? await deps.getGroupSchedules(request.academicTermId, courseCodes)
            : [];
          const groupSchedules = availableGroupSchedules.filter(
            (group) => group.major === profile.major && group.semester === profile.currentSemester,
          );
          const groupScheduleByNumber = new Map(
            groupSchedules.map((group) => [group.groupNumber, group]),
          );
          const populatedDesiredByNumber = new Map(
            request.desiredGroupTemplateIds.map((template) => [template.groupNumber, template]),
          );

          const toGroupDetails = (
            groupNumber: string,
            template: PopulatedGroupTemplate | null,
            snapshot?: RequestScheduleSnapshot,
          ) => {
            const schedule = groupScheduleByNumber.get(groupNumber);
            const assignments = template?.assignments ?? [];
            const codes = snapshot
              ? [...new Set(snapshot.sessions.map((session) => session.courseCode))].sort()
              : (schedule?.courseCodes ??
                [...new Set(assignments.map((a) => a.courseCode))].sort());
            return {
              templateId: template?._id.toString() ?? schedule?.templateId ?? null,
              groupNumber,
              major: template?.major ?? schedule?.major ?? profile.major ?? null,
              semester: template?.semester ?? schedule?.semester ?? profile.currentSemester ?? null,
              courseCodes: codes,
              sessions: snapshot
                ? snapshot.sessions.map((session) => ({
                    ...session,
                    instructor: session.instructor ?? null,
                  }))
                : (schedule?.sessions ?? []),
              daysOff: snapshot?.daysOff ?? schedule?.daysOff ?? [],
            };
          };

          return {
            id: request._id.toString(),
            academicTermId: request.academicTermId,
            currentGroup: toGroupDetails(
              request.currentGroup,
              request.currentGroupTemplateId,
              request.currentSchedule,
            ),
            desiredGroups: request.desiredGroups.map((groupNumber) =>
              toGroupDetails(groupNumber, populatedDesiredByNumber.get(groupNumber) ?? null),
            ),
            submittedAt: request.createdAt.toISOString(),
            status: swapRequestStatusSchema.parse(request.status),
          };
        }),
      );
    },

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
        currentGroupTemplateId: asTemplateObjectId(
          (await deps.getStudentSchedule(student.id, schedule.term.id))?.standardTemplateId,
        ),
        currentSchedule: {
          scheduleId: schedule.id,
          revision: schedule.revision,
          sessions: schedule.sessions.map((session) => ({ ...session })),
          daysOff: [...schedule.daysOff],
        },
        desiredGroups: [...input.desiredGroups],
        desiredGroupTemplateIds: input.desiredGroups.flatMap((groupNumber) => {
          const group = eligibleGroups.find((eligible) => eligible.groupNumber === groupNumber);
          const templateId = asTemplateObjectId(group?.templateId);
          return templateId ? [templateId] : [];
        }),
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
