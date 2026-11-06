import { calculateCreditHourAllowance } from "../accounts/academic-policy.js";
import {
  findAdvisingStudentsByStudentId,
  getAccountIdentity,
  getScheduleStudent,
  getStudentProfile,
} from "../accounts/service.js";
import { listPriorCourseCodes, normalizeCourseCode } from "../advising/service.js";
import { courseService, getCoursesByCodes } from "../courses/service.js";
import { hasAcceptedGraduationPlan } from "../graduation/service.js";
import { getCurrentTermCreditLoad } from "../schedules/service.js";
import { ExtraHoursRequest } from "./model.js";

export const ABSOLUTE_MAXIMUM_HOURS = 34;
export const NON_GRADUATING_EXTRA_HOURS = 3;
export const REPEATED_COURSE_HOUR_PRICE = 1000;
export const NEW_COURSE_HOUR_PRICE = 800;

export class ExtraCreditHoursRequestError extends Error {
  constructor(
    public readonly status: 400 | 403 | 404,
    message: string,
  ) {
    super(message);
    this.name = "ExtraCreditHoursRequestError";
  }
}

export type ExtraCreditCourseQuote = {
  courseCode: string;
  courseName: string;
  creditHours: number;
  classification: "repeated" | "new";
  pricePerHour: number;
  subtotal: number;
};

export type ExtraCreditHoursRequestView = {
  id: string;
  studentId: string;
  advisorId: string;
  academicTermId: string;
  status: "pending";
  requestedHours: number;
  courses: ExtraCreditCourseQuote[];
  totalCost: number;
  currentCreditHours: number;
  maximumTotalHours: number;
  submittedAt: string;
};

export type CoordinatorExtraHoursRequest = {
  id: string;
  student: { id: string; fullName: string; studentId: string };
  advisor: { id: string; fullName: string | null } | null;
  academicTermId: string;
  status: "pending" | "awaiting-payment-choice" | "deferred";
  requestedHours: number;
  courses: Array<
    Omit<ExtraCreditCourseQuote, "classification"> & {
      classification?: "repeated" | "new";
    }
  >;
  totalCost: number;
  submittedAt: string;
};

export type ExtraCreditHoursContext = {
  studentId: string;
  academicStanding: "good-academic-standing" | "probation" | null;
  currentCreditHours: number;
  standardAllowance: number | null;
  graduatingWithinOneYear: boolean;
  maximumTotalHours: number | null;
  blockedReason: string | null;
  courses: ExtraCreditCourseQuote[];
};

type Caller = { id: string; role: string };
type ProfileSnapshot = {
  academicStanding?: "good-academic-standing" | "probation" | null;
  currentSemester?: number | null;
} | null;

type CatalogueCourse = {
  code: string;
  name: string;
  creditHours?: number | null;
};

const extraHoursStatuses = ["pending", "awaiting-payment-choice", "deferred"] as const;

async function listExtraHoursRequests(studentUserIds: readonly string[]) {
  if (studentUserIds.length === 0) return [];
  const requests = await ExtraHoursRequest.find({ studentUserId: { $in: [...studentUserIds] } })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  return requests.flatMap((request) => {
    if (!extraHoursStatuses.includes(request.status as (typeof extraHoursStatuses)[number])) {
      return [];
    }
    return [
      {
        id: request._id.toString(),
        studentUserId: request.studentUserId,
        advisorUserId: request.advisorUserId ?? null,
        academicTermId: request.academicTermId,
        status: request.status as (typeof extraHoursStatuses)[number],
        courses: request.courses.map((course) => ({
          courseCode: course.courseCode,
          courseName: course.courseName,
          creditHours: course.creditHours,
          classification: course.classification,
          pricePerHour: course.pricePerHour,
          subtotal: course.subtotal,
        })),
        requestedHours: request.requestedHours ?? null,
        totalCost: request.totalCost,
        submittedAt: request.createdAt ?? new Date(0),
      },
    ];
  });
}

function defaultDeps() {
  return {
    getStudent: getScheduleStudent,
    getProfile: async (studentUserId: string): Promise<ProfileSnapshot> =>
      getStudentProfile(studentUserId),
    getCreditLoad: getCurrentTermCreditLoad,
    hasAcceptedPlan: hasAcceptedGraduationPlan,
    getCourses: async (codes: readonly string[]): Promise<CatalogueCourse[]> =>
      getCoursesByCodes(codes),
    listCourses: async (): Promise<CatalogueCourse[]> => courseService.listCourses(),
    listPriorCourseCodes,
    createRequest: async (doc: {
      studentUserId: string;
      advisorUserId: string;
      academicTermId: string;
      status: "pending";
      courses: ExtraCreditCourseQuote[];
      requestedHours: number;
      totalCost: number;
    }) => {
      const request = await ExtraHoursRequest.create(doc);
      return { id: request._id.toString(), submittedAt: request.createdAt ?? new Date() };
    },
  };
}

export type ExtraCreditHoursDeps = ReturnType<typeof defaultDeps>;

type ExtraHoursSearchDeps = {
  findStudentsByStudentId: typeof findAdvisingStudentsByStudentId;
  getIdentity: typeof getAccountIdentity;
  listRequests: typeof listExtraHoursRequests;
};

function defaultSearchDeps(): ExtraHoursSearchDeps {
  return {
    findStudentsByStudentId: findAdvisingStudentsByStudentId,
    getIdentity: getAccountIdentity,
    listRequests: listExtraHoursRequests,
  };
}

export function maximumTotalHours(input: {
  semester: number | null | undefined;
  standing: "good-academic-standing" | "probation" | null | undefined;
  graduatingWithinOneYear: boolean;
}): { maximumTotalHours: number; standardAllowance: number | null } | { blockedReason: string } {
  if (input.standing === "probation") {
    return { blockedReason: "Probation students cannot receive extra credit hours." };
  }
  const allowance = calculateCreditHourAllowance(input.semester, input.standing);
  if (input.graduatingWithinOneYear) {
    return {
      maximumTotalHours: ABSOLUTE_MAXIMUM_HOURS,
      standardAllowance: allowance?.standardHours ?? null,
    };
  }
  if (!allowance) {
    return { blockedReason: "This student's standard credit-hour allowance is not defined." };
  }
  return {
    maximumTotalHours: Math.min(
      allowance.standardHours + NON_GRADUATING_EXTRA_HOURS,
      ABSOLUTE_MAXIMUM_HOURS,
    ),
    standardAllowance: allowance.standardHours,
  };
}

function quoteCourses(
  selected: { code: string; name: string; creditHours: number }[],
  priorCodes: ReadonlySet<string>,
): ExtraCreditCourseQuote[] {
  return selected.map((course) => {
    const classification = priorCodes.has(normalizeCourseCode(course.code)) ? "repeated" : "new";
    const pricePerHour =
      classification === "repeated" ? REPEATED_COURSE_HOUR_PRICE : NEW_COURSE_HOUR_PRICE;
    return {
      courseCode: course.code,
      courseName: course.name,
      creditHours: course.creditHours,
      classification,
      pricePerHour,
      subtotal: course.creditHours * pricePerHour,
    };
  });
}

export function createExtraCreditHoursService(
  overrides: Partial<ExtraCreditHoursDeps> = {},
  searchOverrides: Partial<ExtraHoursSearchDeps> = {},
) {
  const deps = { ...defaultDeps(), ...overrides };
  const searchDeps = { ...defaultSearchDeps(), ...searchOverrides };

  async function loadStudent(studentId: string) {
    const student = await deps.getStudent(studentId);
    if (!student) throw new ExtraCreditHoursRequestError(404, "Advising student not found.");
    if (student.studentType !== "advising-student") {
      throw new ExtraCreditHoursRequestError(
        404,
        "Extra credit hours can be requested only for an advising student.",
      );
    }
    const profile = await deps.getProfile(student.id);
    if (!profile) throw new ExtraCreditHoursRequestError(404, "Advising student not found.");
    return { student, profile };
  }

  async function policyFor(studentId: string) {
    const { student, profile } = await loadStudent(studentId);
    const [load, graduatingWithinOneYear, priorCodes] = await Promise.all([
      deps.getCreditLoad(student.id),
      deps.hasAcceptedPlan(student.id),
      deps.listPriorCourseCodes(student.id),
    ]);
    if (!load.academicTermId) {
      throw new ExtraCreditHoursRequestError(
        400,
        "This advising student has no current academic term.",
      );
    }
    const limit = maximumTotalHours({
      semester: profile.currentSemester,
      standing: profile.academicStanding,
      graduatingWithinOneYear,
    });
    return {
      student,
      profile,
      load: { ...load, academicTermId: load.academicTermId },
      graduatingWithinOneYear,
      priorCodes: new Set(priorCodes),
      limit,
    };
  }

  return {
    async getContext(caller: Caller, studentId: string): Promise<ExtraCreditHoursContext> {
      if (caller.role !== "advisor") {
        throw new ExtraCreditHoursRequestError(403, "Advisor access required.");
      }
      const policy = await policyFor(studentId);
      const catalogue = await deps.listCourses();
      const scheduled = new Set(
        policy.load.courseCodes.map((courseCode) => normalizeCourseCode(courseCode)),
      );
      const courses = quoteCourses(
        catalogue.flatMap((course) => {
          if (scheduled.has(normalizeCourseCode(course.code))) return [];
          if (
            course.creditHours == null ||
            !Number.isInteger(course.creditHours) ||
            course.creditHours < 1
          ) {
            return [];
          }
          return [{ code: course.code, name: course.name, creditHours: course.creditHours }];
        }),
        policy.priorCodes,
      );
      const base = {
        studentId: policy.student.id,
        academicStanding: policy.profile.academicStanding ?? null,
        currentCreditHours: policy.load.totalCreditHours,
        graduatingWithinOneYear: policy.graduatingWithinOneYear,
        courses,
      };
      if ("blockedReason" in policy.limit) {
        return {
          ...base,
          standardAllowance: null,
          maximumTotalHours: null,
          blockedReason: policy.limit.blockedReason,
        };
      }
      return {
        ...base,
        standardAllowance: policy.limit.standardAllowance,
        maximumTotalHours: policy.limit.maximumTotalHours,
        blockedReason: null,
      };
    },

    async createRequest(
      caller: Caller,
      input: { studentId: string; courseCodes: string[]; requestedHours: number },
    ): Promise<ExtraCreditHoursRequestView> {
      if (caller.role !== "advisor") {
        throw new ExtraCreditHoursRequestError(403, "Advisor access required.");
      }
      const normalized = input.courseCodes.map((courseCode) => normalizeCourseCode(courseCode));
      if (normalized.some((courseCode) => !courseCode)) {
        throw new ExtraCreditHoursRequestError(400, "Select a catalogue course.");
      }
      if (new Set(normalized).size !== normalized.length) {
        throw new ExtraCreditHoursRequestError(400, "Selected courses must be unique.");
      }
      const policy = await policyFor(input.studentId);
      if ("blockedReason" in policy.limit) {
        throw new ExtraCreditHoursRequestError(400, policy.limit.blockedReason);
      }
      const scheduled = new Set(
        policy.load.courseCodes.map((courseCode) => normalizeCourseCode(courseCode)),
      );
      const alreadyScheduled = normalized.find((courseCode) => scheduled.has(courseCode));
      if (alreadyScheduled) {
        throw new ExtraCreditHoursRequestError(
          400,
          `Course ${alreadyScheduled} is already on the current schedule.`,
        );
      }
      const catalogue = await deps.getCourses(normalized);
      const byCode = new Map(catalogue.map((course) => [normalizeCourseCode(course.code), course]));
      const selected = normalized.map((courseCode) => {
        const course = byCode.get(courseCode);
        if (!course)
          throw new ExtraCreditHoursRequestError(400, `Course ${courseCode} was not found.`);
        if (
          course.creditHours == null ||
          !Number.isInteger(course.creditHours) ||
          course.creditHours < 1
        ) {
          throw new ExtraCreditHoursRequestError(
            400,
            `Course ${courseCode} has no catalogue credit hours.`,
          );
        }
        return { code: course.code, name: course.name, creditHours: course.creditHours };
      });
      const courseHours = selected.reduce((total, course) => total + course.creditHours, 0);
      if (courseHours !== input.requestedHours) {
        throw new ExtraCreditHoursRequestError(
          400,
          "Requested hours must equal the selected courses' credit hours.",
        );
      }
      const projected = policy.load.totalCreditHours + input.requestedHours;
      if (projected > policy.limit.maximumTotalHours) {
        const standardCap =
          policy.limit.standardAllowance == null
            ? null
            : policy.limit.standardAllowance + NON_GRADUATING_EXTRA_HOURS;
        const limitedByStandard =
          !policy.graduatingWithinOneYear &&
          standardCap != null &&
          standardCap < ABSOLUTE_MAXIMUM_HOURS &&
          policy.limit.maximumTotalHours === standardCap;
        throw new ExtraCreditHoursRequestError(
          400,
          limitedByStandard
            ? "Requested extra hours would exceed the standard allowance by more than 3 hours."
            : "Requested extra hours would exceed 34 total hours.",
        );
      }
      const courses = quoteCourses(selected, policy.priorCodes);
      const totalCost = courses.reduce((total, course) => total + course.subtotal, 0);
      const created = await deps.createRequest({
        studentUserId: policy.student.id,
        advisorUserId: caller.id,
        academicTermId: policy.load.academicTermId,
        status: "pending",
        courses,
        requestedHours: input.requestedHours,
        totalCost,
      });
      return {
        id: created.id,
        studentId: policy.student.id,
        advisorId: caller.id,
        academicTermId: policy.load.academicTermId,
        status: "pending",
        requestedHours: input.requestedHours,
        courses,
        totalCost,
        currentCreditHours: policy.load.totalCreditHours,
        maximumTotalHours: policy.limit.maximumTotalHours,
        submittedAt: created.submittedAt.toISOString(),
      };
    },

    async searchByStudentId(studentId: string): Promise<CoordinatorExtraHoursRequest[]> {
      const students = await searchDeps.findStudentsByStudentId(studentId);
      if (students.length === 0) return [];
      const studentsById = new Map(students.map((student) => [student.id, student]));
      const records = await searchDeps.listRequests([...studentsById.keys()]);
      const advisorNames = new Map<string, string | null>();
      for (const record of records) {
        if (!record.advisorUserId || advisorNames.has(record.advisorUserId)) continue;
        const identity = await searchDeps.getIdentity(record.advisorUserId);
        advisorNames.set(record.advisorUserId, identity?.fullName ?? null);
      }
      return records.flatMap((record) => {
        const student = studentsById.get(record.studentUserId);
        if (!student) return [];
        const requestedHours =
          record.requestedHours ??
          record.courses.reduce((total, course) => total + course.creditHours, 0);
        if (!Number.isInteger(requestedHours) || requestedHours < 1) return [];
        return [
          {
            id: record.id,
            student,
            advisor: record.advisorUserId
              ? {
                  id: record.advisorUserId,
                  fullName: advisorNames.get(record.advisorUserId) ?? null,
                }
              : null,
            academicTermId: record.academicTermId,
            status: record.status,
            requestedHours,
            courses: record.courses.map((course) => ({
              courseCode: course.courseCode,
              courseName: course.courseName,
              creditHours: course.creditHours,
              ...(course.classification === "repeated" || course.classification === "new"
                ? { classification: course.classification }
                : {}),
              pricePerHour: course.pricePerHour,
              subtotal: course.subtotal,
            })),
            totalCost: record.totalCost,
            submittedAt: record.submittedAt.toISOString(),
          },
        ];
      });
    },
  };
}

export const extraCreditHoursService = createExtraCreditHoursService();
