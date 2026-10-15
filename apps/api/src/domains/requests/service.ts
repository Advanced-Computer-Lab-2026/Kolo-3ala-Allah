import { Types } from "mongoose";
import { getScheduleStudent, getStudentProfile, type CurrentAccount } from "../accounts/service.js";
import { StudentProfile } from "../accounts/model.js";
import { calendarService } from "../schedules/calendar-service.js";
import { getEligibleDestinationGroups, getStoredStudentSchedule } from "../schedules/service.js";
import { ScheduleWorkflow, StudentSchedule } from "../schedules/model.js";
import { scheduleStage } from "../schedules/visibility.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { SwapRequest } from "./model.js";
import {
  swapRequestStatusSchema,
  type CreateSwapRequest,
  type EligibleSwapRequestView,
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
  assignments: { courseCode: string; offeringRevision: number; slotIds: string[] }[];
};

type EligibleSwapRequestRecord = {
  _id: Types.ObjectId;
  requester: Types.ObjectId;
  academicTermId: string;
  currentGroup: string;
  currentGroupTemplateId: PopulatedGroupTemplate | null;
  currentSchedule: SwapRequestView["currentSchedule"];
  desiredGroups: string[];
  desiredGroupTemplateIds: (PopulatedGroupTemplate | null)[];
  status: string;
  createdAt: Date;
};

type EligibleRequesterProfile = {
  _id: Types.ObjectId;
  userId: string;
  currentAcademicTermId: string | null;
  major: string | null;
  currentSemester: number;
};

type EligibleRequesterSchedule = {
  _id: Types.ObjectId;
  studentUserId: string;
  academicTermId: string;
  kind: string;
  revision: number;
  standardTemplateId: string | null;
  groupNumber: string | null;
  assignments: { courseCode: string; offeringRevision: number; slotIds: string[] }[];
  validation?: {
    revision?: number | null;
    checkedAt?: Date | null;
    checkedBy?: string | null;
    blockingIssues?: string[];
  };
};

type EligibleRequesterWorkflow = {
  studentUserId: string;
  actions: {
    action: string;
    sourceId: string;
    revision?: number | null;
    actorRole?: string | null;
  }[];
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
  findIncomingOpenSwapRequests: async (
    academicTermId: string,
    groupNumber: string,
    viewerProfileId: Types.ObjectId,
  ): Promise<EligibleSwapRequestRecord[]> => {
    const requests = await SwapRequest.find({
      status: "Open",
      academicTermId,
      desiredGroups: groupNumber,
      requester: { $ne: viewerProfileId },
    })
      .select(
        "requester academicTermId currentGroup currentGroupTemplateId currentSchedule desiredGroups desiredGroupTemplateIds status createdAt",
      )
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
    return requests as unknown as EligibleSwapRequestRecord[];
  },
  findRequesterProfiles: async (
    requesterIds: Types.ObjectId[],
    academicTermId: string,
  ): Promise<EligibleRequesterProfile[]> =>
    (await StudentProfile.find({
      _id: { $in: requesterIds },
      currentAcademicTermId: academicTermId,
    })
      .select("_id userId currentAcademicTermId major currentSemester")
      .lean()) as unknown as EligibleRequesterProfile[],
  findRequesterSchedules: async (
    userIds: string[],
    academicTermId: string,
  ): Promise<EligibleRequesterSchedule[]> =>
    (await StudentSchedule.find({ studentUserId: { $in: userIds }, academicTermId })
      .select(
        "_id studentUserId academicTermId kind revision standardTemplateId groupNumber assignments validation",
      )
      .lean()) as unknown as EligibleRequesterSchedule[],
  findRequesterWorkflows: async (
    userIds: string[],
    academicTermId: string,
  ): Promise<EligibleRequesterWorkflow[]> =>
    (await ScheduleWorkflow.find({ studentUserId: { $in: userIds }, academicTermId })
      .select("studentUserId actions.action actions.sourceId actions.revision actions.actorRole")
      .lean()) as unknown as EligibleRequesterWorkflow[],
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

function courseCodeSet(codes: readonly string[]) {
  return [...new Set(codes)].sort();
}

function sameCourseCodeSet(left: readonly string[], right: readonly string[]) {
  const leftSet = courseCodeSet(left);
  const rightSet = courseCodeSet(right);
  return (
    leftSet.length === rightSet.length && leftSet.every((code, index) => code === rightSet[index])
  );
}

function scheduleAssignmentKey(
  assignments: readonly {
    courseCode: string;
    offeringRevision: number;
    slotIds: readonly string[];
  }[],
) {
  return JSON.stringify(
    assignments
      .map((assignment) => ({
        courseCode: assignment.courseCode,
        offeringRevision: assignment.offeringRevision,
        slotIds: [...assignment.slotIds].sort(),
      }))
      .sort((left, right) => left.courseCode.localeCompare(right.courseCode)),
  );
}

function scheduleSessionKey(
  sessions: readonly EligibleSwapRequestView["currentGroup"]["sessions"][number][],
) {
  return JSON.stringify(
    sessions
      .map(({ instructor: _instructor, ...session }) => session)
      .sort((left, right) => left.id.localeCompare(right.id)),
  );
}

function sameNumberSet(left: readonly number[], right: readonly number[]) {
  const leftSet = [...new Set(left)].sort((a, b) => a - b);
  const rightSet = [...new Set(right)].sort((a, b) => a - b);
  return (
    leftSet.length === rightSet.length && leftSet.every((day, index) => day === rightSet[index])
  );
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

    async getEligibleSwapRequests(caller: CurrentAccount): Promise<EligibleSwapRequestView[]> {
      if (caller.role !== "normal-student") {
        throw new SwapRequestError(
          403,
          "Only normal students may view eligible open swap requests.",
        );
      }

      const viewerProfile = await deps.getStudentProfile(caller.id);
      if (!viewerProfile?._id || !Types.ObjectId.isValid(viewerProfile._id.toString())) {
        throw new SwapRequestError(404, "Student profile not found.");
      }
      if (!viewerProfile.currentAcademicTermId) return [];

      const viewerProfileId = new Types.ObjectId(viewerProfile._id.toString());
      const weeklySchedule = await deps.getWeeklySchedule(caller);
      const viewerSchedule = weeklySchedule.schedule;
      if (
        weeklySchedule.availability !== "available" ||
        !viewerSchedule ||
        viewerSchedule.kind !== "standard" ||
        viewerSchedule.stage !== "processed" ||
        !viewerSchedule.groupNumber ||
        viewerSchedule.term.id !== viewerProfile.currentAcademicTermId
      ) {
        return [];
      }

      const termId = viewerProfile.currentAcademicTermId;
      const viewerRecord = await deps.getStudentSchedule(caller.id, termId);
      if (
        !viewerRecord ||
        viewerRecord.kind !== "standard" ||
        viewerRecord._id.toString() !== viewerSchedule.id ||
        viewerRecord.revision !== viewerSchedule.revision ||
        viewerRecord.groupNumber !== viewerSchedule.groupNumber
      ) {
        return [];
      }

      const viewerCourseCodes = courseCodeSet(
        viewerRecord.assignments.map((assignment) => assignment.courseCode),
      );
      if (
        viewerCourseCodes.length === 0 ||
        !sameCourseCodeSet(
          viewerCourseCodes,
          viewerSchedule.sessions.map((session) => session.courseCode),
        )
      ) {
        return [];
      }

      // This lookup validates published group templates and their complete slot assignments.
      const validGroupSchedules = await deps.getGroupSchedules(termId, viewerCourseCodes);
      const viewerGroupIsProcessed = validGroupSchedules.some(
        (group) =>
          group.templateId === viewerRecord.standardTemplateId &&
          group.groupNumber === viewerRecord.groupNumber &&
          group.major === viewerProfile.major &&
          group.semester === viewerProfile.currentSemester &&
          group.academicTermId === termId,
      );
      if (!viewerGroupIsProcessed) return [];

      const incomingRequests = await deps.findIncomingOpenSwapRequests(
        termId,
        viewerSchedule.groupNumber,
        viewerProfileId,
      );
      const requesterIds = [
        ...new Map(
          incomingRequests
            .filter((request) => Types.ObjectId.isValid(request.requester?.toString() ?? ""))
            .map((request) => {
              const id = new Types.ObjectId(request.requester.toString());
              return [id.toString(), id] as const;
            }),
        ).values(),
      ];
      if (requesterIds.length === 0) return [];

      const requesterProfiles = await deps.findRequesterProfiles(requesterIds, termId);
      const userIds = requesterProfiles.map((profile) => profile.userId);
      if (userIds.length === 0) return [];
      const [requesterSchedules, requesterWorkflows] = await Promise.all([
        deps.findRequesterSchedules(userIds, termId),
        deps.findRequesterWorkflows(userIds, termId),
      ]);

      const profileById = new Map(
        requesterProfiles.map((profile) => [profile._id.toString(), profile]),
      );
      const scheduleByUserId = new Map(
        requesterSchedules.map((schedule) => [schedule.studentUserId, schedule]),
      );
      const workflowByUserId = new Map(
        requesterWorkflows.map((workflow) => [workflow.studentUserId, workflow]),
      );
      const validGroupByTemplateId = new Map(
        validGroupSchedules.map((group) => [group.templateId, group]),
      );

      const eligible: EligibleSwapRequestView[] = [];
      for (const request of incomingRequests) {
        if (
          !Types.ObjectId.isValid(request.requester?.toString() ?? "") ||
          request.status !== "Open" ||
          request.academicTermId !== termId ||
          !request.desiredGroups.includes(viewerSchedule.groupNumber)
        ) {
          continue;
        }

        const requesterId = request.requester.toString();
        if (requesterId === viewerProfileId.toString()) continue;
        const profile = profileById.get(requesterId);
        if (!profile || profile.currentAcademicTermId !== termId) continue;

        const schedule = scheduleByUserId.get(profile.userId);
        const workflow = workflowByUserId.get(profile.userId);
        if (
          !schedule ||
          !workflow ||
          schedule.academicTermId !== termId ||
          schedule.kind !== "standard" ||
          !schedule.groupNumber ||
          schedule.groupNumber !== request.currentGroup ||
          !schedule.standardTemplateId ||
          !Types.ObjectId.isValid(schedule.standardTemplateId) ||
          scheduleStage(
            "standard",
            schedule._id.toString(),
            schedule.revision,
            workflow.actions,
          ) !== "processed" ||
          schedule.validation?.revision !== schedule.revision ||
          !schedule.validation.checkedAt ||
          !schedule.validation.checkedBy ||
          (schedule.validation.blockingIssues?.length ?? 0) > 0 ||
          request.currentSchedule.scheduleId !== schedule._id.toString() ||
          request.currentSchedule.revision !== schedule.revision
        ) {
          continue;
        }

        const requesterCourseCodes = courseCodeSet(
          schedule.assignments.map((assignment) => assignment.courseCode),
        );
        const snapshotCourseCodes = courseCodeSet(
          request.currentSchedule.sessions.map((session) => session.courseCode),
        );
        if (
          !sameCourseCodeSet(requesterCourseCodes, viewerCourseCodes) ||
          !sameCourseCodeSet(snapshotCourseCodes, viewerCourseCodes) ||
          request.currentSchedule.sessions.length === 0
        ) {
          continue;
        }

        const currentGroupSchedule = validGroupByTemplateId.get(schedule.standardTemplateId);
        const currentTemplate = request.currentGroupTemplateId;
        if (
          !currentGroupSchedule ||
          currentGroupSchedule.groupNumber !== request.currentGroup ||
          currentGroupSchedule.major !== profile.major ||
          currentGroupSchedule.semester !== profile.currentSemester ||
          currentGroupSchedule.academicTermId !== termId ||
          !currentTemplate ||
          currentTemplate._id.toString() !== schedule.standardTemplateId ||
          currentTemplate.groupNumber !== request.currentGroup ||
          currentTemplate.academicTermId !== termId ||
          currentTemplate.major !== profile.major ||
          currentTemplate.semester !== profile.currentSemester ||
          scheduleAssignmentKey(currentTemplate.assignments) !==
            scheduleAssignmentKey(schedule.assignments) ||
          scheduleSessionKey(request.currentSchedule.sessions) !==
            scheduleSessionKey(currentGroupSchedule.sessions) ||
          !sameNumberSet(request.currentSchedule.daysOff, currentGroupSchedule.daysOff)
        ) {
          continue;
        }

        const desiredGroups = request.desiredGroups.map((groupNumber) => {
          const desiredTemplate = request.desiredGroupTemplateIds.find(
            (template) => template?.groupNumber === groupNumber,
          );
          const resolvedSchedule = desiredTemplate
            ? validGroupByTemplateId.get(desiredTemplate._id.toString())
            : validGroupSchedules.find(
                (group) =>
                  group.groupNumber === groupNumber &&
                  group.major === profile.major &&
                  group.semester === profile.currentSemester,
              );
          const courseCodes =
            resolvedSchedule?.courseCodes ??
            desiredTemplate?.assignments.map((assignment) => assignment.courseCode).sort() ??
            requesterCourseCodes;

          return {
            templateId: resolvedSchedule?.templateId ?? desiredTemplate?._id.toString() ?? null,
            groupNumber,
            major: resolvedSchedule?.major ?? desiredTemplate?.major ?? profile.major,
            semester:
              resolvedSchedule?.semester ?? desiredTemplate?.semester ?? profile.currentSemester,
            courseCodes,
            assignments:
              desiredTemplate?.assignments.map((assignment) => ({
                courseCode: assignment.courseCode,
                slotIds: [...assignment.slotIds],
              })) ?? [],
            sessions: resolvedSchedule?.sessions ?? [],
            daysOff: resolvedSchedule?.daysOff ?? [],
          };
        });

        eligible.push({
          id: request._id.toString(),
          academicTermId: termId,
          currentGroup: {
            templateId: currentGroupSchedule.templateId,
            groupNumber: request.currentGroup,
            major: currentGroupSchedule.major,
            semester: currentGroupSchedule.semester,
            courseCodes: requesterCourseCodes,
            assignments: schedule.assignments.map((assignment) => ({
              courseCode: assignment.courseCode,
              slotIds: [...assignment.slotIds],
            })),
            sessions: request.currentSchedule.sessions.map((session) => ({
              ...session,
              instructor: session.instructor ?? null,
            })),
            daysOff: [...request.currentSchedule.daysOff],
          },
          desiredGroups,
          submittedAt: request.createdAt.toISOString(),
          status: "Open",
        });
      }

      return eligible;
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
