import type { RosterStudent } from "../accounts/service.js";
import {
  findStudentUserIdsByProfile,
  getAllStudents,
  getStudentProfile,
  listActiveAdvisors,
  listAdvisingStudentMajors,
  searchAdvisingStudents as searchStudents,
} from "../accounts/service.js";
import { advisingReasons } from "../accounts/contract.js";
import { advisingScheduleStatuses } from "../schedules/contract.js";
import {
  pendingRequestTypes,
  type AdvisingStudentFilterOptions,
  type AdvisingStudentsQuery,
  type PendingRequestType,
} from "./contract.js";
import { getCoursesByCodes } from "../courses/service.js";
import { AcademicCourseRecord, MandatoryCourseRemovalRequest } from "./model.js";
import type { z } from "zod";

export type AdvisingStudent = RosterStudent;

export type MandatoryCourseRemovalReason =
  | "first-makeup"
  | "second-makeup"
  | "credit-hours-deferral"
  | "restricted-course-pair";

export type MandatoryCourseCandidates = z.infer<
  typeof import("./contract.js").mandatoryCourseCandidatesSchema
>;

export async function getAdvisingStudents(): Promise<AdvisingStudent[]> {
  return getAllStudents({ studentType: "advising-student" });
}

export async function searchAdvisingStudentRoster(query: string): Promise<AdvisingStudent[]> {
  return searchStudents(query);
}

const pendingRequestStudentFinders: Record<PendingRequestType, () => Promise<string[]>> = {
  "mandatory-course-removal": () =>
    MandatoryCourseRemovalRequest.distinct("studentUserId", { status: "pending" }),
};

/** Advising students matching the optional search and every selected filter. */
export async function filterAdvisingStudents(
  filters: AdvisingStudentsQuery,
): Promise<AdvisingStudent[]> {
  const { q, assignedAdvisorId, major, advisingReason, scheduleStatus, pendingRequestType } =
    filters;

  const candidateIdSets: Set<string>[] = [];

  if (assignedAdvisorId || major || advisingReason) {
    candidateIdSets.push(
      new Set(await findStudentUserIdsByProfile({ assignedAdvisorId, major, advisingReason })),
    );
  }

  if (pendingRequestType) {
    candidateIdSets.push(new Set(await pendingRequestStudentFinders[pendingRequestType]()));
  }

  const candidateIds = candidateIdSets.length
    ? [...candidateIdSets[0]!].filter((id) => candidateIdSets.every((ids) => ids.has(id)))
    : undefined;

  const search = q?.trim();
  let students: AdvisingStudent[];

  if (search) {
    const allowed = candidateIds && new Set(candidateIds);

    students = (await searchStudents(search)).filter(
      (student) => !allowed || allowed.has(student.id),
    );
  } else if (candidateIds) {
    students = candidateIds.length
      ? await getAllStudents({ studentType: "advising-student", userIds: candidateIds })
      : [];
  } else {
    students = await getAdvisingStudents();
  }

  return scheduleStatus
    ? students.filter((student) => student.schedule.status === scheduleStatus)
    : students;
}

export async function getAdvisingStudentFilterOptions(): Promise<AdvisingStudentFilterOptions> {
  const [advisors, majors] = await Promise.all([listActiveAdvisors(), listAdvisingStudentMajors()]);

  return {
    advisors,
    majors,
    advisingReasons: [...advisingReasons],
    scheduleStatuses: [...advisingScheduleStatuses],
    pendingRequestTypes: [...pendingRequestTypes],
  };
}

/** Identity used for mandatory-course candidates. Failed and unattended courses stay mandatory unless an approved removal matches this code. */
export function normalizeCourseCode(courseCode: string) {
  return courseCode.trim().toUpperCase().replace(/\s+/g, " ");
}

type CandidateCourseRecord = {
  code: string;
  name?: string | null;
  creditHours?: number | null;
  courseType?: "core" | "elective" | "huma" | null;
};

type CandidateAcademicRecord = {
  courseCode: string;
  courseName?: string | null;
  status: "failed" | "unattended";
  grade?: string | null;
  academicTermLabel?: string | null;
};

export function buildMandatoryCourseCandidates(
  studentUserId: string,
  records: CandidateAcademicRecord[],
  approvedRemovals: { courseCode: string }[],
  courses: CandidateCourseRecord[],
): MandatoryCourseCandidates {
  const removedCodes = new Set(
    approvedRemovals.map((removal) => normalizeCourseCode(removal.courseCode)),
  );

  const courseMap = new Map(courses.map((course) => [normalizeCourseCode(course.code), course]));

  const candidateMap = new Map<
    string,
    {
      sourceStatuses: Set<"failed" | "unattended">;
      latestAcademicTermLabel: string | null;
      latestGrade: string | null;
      courseName: string | null;
    }
  >();

  for (const record of records) {
    const courseCode = normalizeCourseCode(record.courseCode);

    if (removedCodes.has(courseCode)) continue;

    const current = candidateMap.get(courseCode) ?? {
      sourceStatuses: new Set<"failed" | "unattended">(),
      latestAcademicTermLabel: null,
      latestGrade: null,
      courseName: null,
    };

    current.sourceStatuses.add(record.status);
    current.latestAcademicTermLabel ??= record.academicTermLabel ?? null;
    current.latestGrade ??= record.grade ?? null;
    current.courseName ??= record.courseName ?? null;

    candidateMap.set(courseCode, current);
  }

  return {
    studentId: studentUserId,
    candidates: Array.from(candidateMap.entries())
      .map(([courseCode, candidate]) => {
        const course = courseMap.get(courseCode);

        return {
          courseCode,
          courseName: course?.name ?? candidate.courseName,
          creditHours: course?.creditHours ?? null,
          courseType: course?.courseType ?? null,
          sourceStatuses: Array.from(candidate.sourceStatuses).sort(),
          latestAcademicTermLabel: candidate.latestAcademicTermLabel,
          latestGrade: candidate.latestGrade,
          mandatory: true as const,
        };
      })
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
  };
}

/** Course codes this advising student has already attempted or completed. */
export async function listPriorCourseCodes(studentUserId: string): Promise<string[]> {
  const [records, profile] = await Promise.all([
    AcademicCourseRecord.find({ studentUserId }).select("courseCode").lean(),
    getStudentProfile(studentUserId),
  ]);

  return [
    ...new Set(
      [
        ...records.map((record) => record.courseCode),
        ...(profile?.completedCourses ?? []).map((course) => course.courseCode),
      ]
        .map((courseCode) => normalizeCourseCode(courseCode))
        .filter(Boolean),
    ),
  ];
}

export async function getMandatoryCourseCandidates(
  studentUserId: string,
): Promise<MandatoryCourseCandidates | null> {
  const profile = await getStudentProfile(studentUserId);

  if (!profile) return null;

  const [student] = await getAllStudents({
    userIds: [studentUserId],
    studentType: "advising-student",
  });

  if (!student) return null;

  const records = await AcademicCourseRecord.find({
    studentUserId,
    status: { $in: ["failed", "unattended"] },
  })
    .sort({ attemptedAt: -1, updatedAt: -1 })
    .lean();

  const courseCodes = Array.from(
    new Set(records.map((record) => normalizeCourseCode(record.courseCode))),
  );

  const approvedRemovals = await MandatoryCourseRemovalRequest.find({
    studentUserId,
    courseCode: { $in: courseCodes },
    status: "approved",
  })
    .select("courseCode")
    .lean();

  const courses = await getCoursesByCodes(courseCodes);

  return buildMandatoryCourseCandidates(
    studentUserId,
    records.map((record) => ({
      courseCode: record.courseCode,
      courseName: record.courseName ?? null,
      status: record.status as "failed" | "unattended",
      grade: record.grade ?? null,
      academicTermLabel: record.academicTermLabel ?? null,
    })),
    approvedRemovals,
    courses,
  );
}

export function validateMandatoryCourseRemovalEligibility(
  reasonType: MandatoryCourseRemovalReason,
  failedCourseCount: number,
  completedCreditHours: number,
  hasRestrictedCoursePair: boolean,
) {
  switch (reasonType) {
    case "first-makeup":
      return true;

    case "second-makeup":
      return failedCourseCount >= 1 && failedCourseCount <= 2;

    case "credit-hours-deferral":
      return completedCreditHours > 157;

    case "restricted-course-pair":
      return hasRestrictedCoursePair;

    default:
      return false;
  }
}

// REQ-64: Submit a mandatory-course removal request.
export async function submitMandatoryCourseRemovalRequest(
  studentUserId: string,
  courseCode: string,
  reason: string,
) {
  const normalizedCourseCode = normalizeCourseCode(courseCode);
  const normalizedReason = reason.trim();

  if (!normalizedCourseCode || !normalizedReason) {
    throw new Error("Course code and removal reason are required.");
  }

  const validReasons: MandatoryCourseRemovalReason[] = [
    "first-makeup",
    "second-makeup",
    "credit-hours-deferral",
    "restricted-course-pair",
  ];

  if (!validReasons.includes(normalizedReason as MandatoryCourseRemovalReason)) {
    throw new Error("Invalid mandatory-course removal reason.");
  }

  const profile = await getStudentProfile(studentUserId);

  if (!profile) {
    throw new Error("Student not found.");
  }

  const mandatoryCourses = await getMandatoryCourseCandidates(studentUserId);

  const isMandatory = mandatoryCourses?.candidates.some(
    (course) => course.courseCode === normalizedCourseCode,
  );

  if (!isMandatory) {
    throw new Error("The selected course is not mandatory for this student.");
  }

  const records = await AcademicCourseRecord.find({ studentUserId }).lean();

  const failedCourseCodes = new Set(
    records
      .filter((record) => record.status === "failed")
      .map((record) => normalizeCourseCode(record.courseCode)),
  );

  const failedCourseCount = failedCourseCodes.size;

  const passedCourseCodes = new Set([
    ...records
      .filter((record) => record.status === "passed")
      .map((record) => normalizeCourseCode(record.courseCode)),
    ...(profile.completedCourses ?? []).map((course) => normalizeCourseCode(course.courseCode)),
  ]);

  const completedCourses = await getCoursesByCodes([...passedCourseCodes]);

  const completedCreditHours = completedCourses.reduce(
    (total, course) => total + (course.creditHours ?? 0),
    0,
  );

  const reasonType = normalizedReason as MandatoryCourseRemovalReason;

  // Specific restricted course pairs are not listed in the source requirements.
  // Requests for this reason remain pending for coordinator review.
  const hasRestrictedCoursePair = false;

  const eligible = validateMandatoryCourseRemovalEligibility(
    reasonType,
    failedCourseCount,
    completedCreditHours,
    hasRestrictedCoursePair,
  );

  if (!eligible) {
    throw new Error("The student does not meet the eligibility rules for this removal reason.");
  }

  const existingRequest = await MandatoryCourseRemovalRequest.findOne({
    studentUserId,
    courseCode: normalizedCourseCode,
    status: "pending",
  });

  if (existingRequest) {
    throw new Error("A pending removal request already exists for this course.");
  }

  const request = await MandatoryCourseRemovalRequest.create({
    studentUserId,
    courseCode: normalizedCourseCode,
    reason: normalizedReason,
    status: "pending",
  });

  return {
    id: request._id.toString(),
    studentUserId: request.studentUserId,
    courseCode: request.courseCode,
    reason: request.reason,
    status: request.status,
  };
}

// REQ-65: Coordinator views pending mandatory-course removal requests.
export async function getPendingMandatoryCourseRemovalRequests() {
  const requests = await MandatoryCourseRemovalRequest.find({
    status: "pending",
  })
    .sort({ createdAt: -1 })
    .lean();

  return requests.map((request) => ({
    id: request._id.toString(),
    studentUserId: request.studentUserId,
    courseCode: request.courseCode,
    reason: request.reason,
    status: request.status,
  }));
}
