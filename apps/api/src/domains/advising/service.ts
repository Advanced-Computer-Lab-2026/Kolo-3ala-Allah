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
