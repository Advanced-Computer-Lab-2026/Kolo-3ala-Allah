import { Types } from "mongoose";
import {
  getAccountIdentity,
  getAcademicAdvisorIdentity,
  getStudentProfile,
} from "../accounts/service.js";
import { courseService } from "../courses/service.js";
import { calendarService } from "../schedules/calendar-service.js";
import type { AcademicHistory } from "./contract.js";
import { curriculumFixtures } from "../courses/curriculum-fixtures.js";

export function createAcademicHistoryService(
  deps = {
    getIdentity: getAccountIdentity,
    getProfile: getStudentProfile,
    getAdvisor: getAcademicAdvisorIdentity,
    getCourses: courseService.listCourses,
    getSchedule: calendarService.getWeeklySchedule,
  },
) {
  return async (studentUserId: string): Promise<AcademicHistory | null> => {
    if (!Types.ObjectId.isValid(studentUserId)) return null;
    const [student, profile] = await Promise.all([
      deps.getIdentity(studentUserId),
      deps.getProfile(studentUserId),
    ]);
    if (!student || student.role !== "advising-student" || !profile) return null;

    const [advisor, weekly, courses] = await Promise.all([
      profile.assignedAdvisorId ? deps.getAdvisor(profile.assignedAdvisorId) : null,
      // Current courses follow the same validated, released view as the student's timetable.
      deps.getSchedule(
        { id: student.id, name: student.fullName, email: student.email, role: "advising-student" },
        student.id,
      ),
      deps.getCourses(),
    ]);
    // Completion is explicit academic data. Exam and makeup attempts do not define a final grade.
    const completedGrades = new Map(
      (profile.completedCourses ?? []).map((course) => [course.courseCode, course.grade]),
    );
    const currentCodes = [
      ...new Set(
        weekly.availability === "available"
          ? (weekly.schedule?.sessions.map((session) => session.courseCode) ?? [])
          : [],
      ),
    ].filter((code) => !completedGrades.has(code));
    const coursesByCode = new Map(courses.map((course) => [course.code, course]));
    const courseView = (code: string) => {
      const course = coursesByCode.get(code);
      return { code, name: course?.name ?? code, creditHours: course?.creditHours ?? null };
    };
    const completedCourses = [...completedGrades.entries()]
      .map(([code, grade]) => ({ ...courseView(code), grade }))
      .sort((a, b) => a.code.localeCompare(b.code));
    const currentCourses = currentCodes
      .map(courseView)
      .sort((a, b) => a.code.localeCompare(b.code));
    const excludedCodes = new Set([...completedGrades.keys(), ...currentCodes]);
    const remainingCourses = courses
      .filter(
        (course) => course.majors.includes(profile.major ?? "") && !excludedCodes.has(course.code),
      )
      .map((course) => ({
        ...courseView(course.code),
        prerequisites: course.prerequisites,
        offeringSeasons: course.offeringSeasons,
      }))
      .sort((a, b) => a.code.localeCompare(b.code));

    return {
      student: {
        id: student.id,
        fullName: student.fullName,
        studentId: profile.studentId,
        advisor,
        major: profile.major ?? null,
        gpa: profile.gpa ?? null,
        completedHours: completedCourses.reduce(
          (total, course) => total + (course.creditHours ?? 0),
          0,
        ),
        currentSemester: profile.currentSemester,
      },
      completedCourses,
      currentCourses,
      remainingCourses,
    };
  };
}

export const getAcademicHistory = createAcademicHistoryService();

export function calculateBachelorProjectEligibility(
  major: string | null | undefined,
  completedCourses: { courseCode: string; grade: string }[],
) {
  if (major !== "CS" && major !== "DMET") return null;

  const requiredCourses = curriculumFixtures.filter(
    (course) =>
      course.majors.includes(major) &&
      course.recommendedSemesters.some((semester) => semester <= 6),
  );

  const recordedGrades = new Map(
    completedCourses.map((course) => [course.courseCode, course.grade]),
  );

  const missingCourses = requiredCourses
    .filter((course) => !recordedGrades.has(course.code))
    .map((course) => course.code);

  const failedCourses = requiredCourses
    .filter((course) => recordedGrades.get(course.code) === "F")
    .map((course) => course.code);

  const englishCourses = ["AS 102", "RPW 401"];

  const missingEnglishCourses = englishCourses.filter((code) => !recordedGrades.has(code));

  const failedEnglishCourses = englishCourses.filter((code) => recordedGrades.get(code) === "F");

  const englishComplete = missingEnglishCourses.length === 0 && failedEnglishCourses.length === 0;

  const eligible = englishComplete && missingCourses.length === 0 && failedCourses.length <= 2;

  return {
    eligible,
    failedCourses,
    missingCourses,
    englishComplete,
  };
}
