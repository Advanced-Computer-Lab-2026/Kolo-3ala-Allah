import { Types } from "mongoose";
import { AccountIdentity, StudentProfile } from "../accounts/model.js";
import { advisorView } from "../accounts/student-mappers.js";
import { Course } from "../courses/model.js";
import { StudentSchedule } from "../schedules/model.js";
import type { AcademicHistory } from "./contract.js";

export async function getAcademicHistory(studentUserId: string): Promise<AcademicHistory | null> {
  if (!Types.ObjectId.isValid(studentUserId)) return null;

  const [student, profile] = await Promise.all([
    AccountIdentity.findById(studentUserId).lean(),
    StudentProfile.findOne({ userId: studentUserId }).lean(),
  ]);
  if (!student?.name || student.role !== "advising-student" || !profile) return null;

  const [advisor, schedule] = await Promise.all([
    profile.assignedAdvisorId ? AccountIdentity.findById(profile.assignedAdvisorId).lean() : null,
    profile.currentAcademicTermId
      ? StudentSchedule.findOne({
          studentUserId,
          academicTermId: profile.currentAcademicTermId,
        }).lean()
      : null,
  ]);

  const completedGrades = new Map(
    (profile.completedCourses ?? []).map((course) => [course.courseCode, course.grade]),
  );
  const currentCodes = [
    ...new Set(schedule?.assignments.map((assignment) => assignment.courseCode) ?? []),
  ];
  const courses = await Course.find({
    $or: [
      { code: { $in: [...completedGrades.keys(), ...currentCodes] } },
      { majors: profile.major },
    ],
  } as any).lean();
  const coursesByCode = new Map(courses.map((course) => [course.code, course]));

  const courseView = (code: string) => {
    const course = coursesByCode.get(code);
    return {
      code,
      name: course?.name ?? code,
      creditHours: course?.creditHours ?? null,
    };
  };
  const completedCourses = [...completedGrades.entries()]
    .map(([code, grade]) => ({ ...courseView(code), grade }))
    .sort((a, b) => a.code.localeCompare(b.code));
  const currentCourses = currentCodes.map(courseView).sort((a, b) => a.code.localeCompare(b.code));
  const excludedCodes = new Set([...completedGrades.keys(), ...currentCodes]);
  const remainingCourses = courses
    .filter(
      (course) => course.majors.includes(profile.major ?? "") && !excludedCodes.has(course.code),
    )
    .map((course) => ({
      code: course.code,
      name: course.name,
      creditHours: course.creditHours ?? null,
      prerequisites: course.prerequisites,
      offeringSeasons: course.offeringSeasons,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  return {
    student: {
      id: student._id.toString(),
      fullName: student.name,
      studentId: profile.studentId,
      advisor: advisorView(
        advisor?.name && advisor.email
          ? {
              id: advisor._id.toString(),
              fullName: advisor.name,
              email: advisor.email,
              role: advisor.role,
            }
          : null,
      ),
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
}
