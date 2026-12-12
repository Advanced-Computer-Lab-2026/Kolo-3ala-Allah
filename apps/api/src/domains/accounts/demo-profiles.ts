import type { Auth } from "../../infrastructure/auth.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { demoSeedTag, demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import type { ClientSession } from "mongoose";
import { StudentProfile } from "./model.js";
import { curriculumFixtures } from "../courses/curriculum-fixtures.js";
import { demoElectiveFixtures } from "../courses/demo-courses.js";

const seedTag = demoSeedTag;

export const demoCsRemaining10 = [
  "MATH 401",
  "CSEN 603",
  "DMET 901",
  "CSEN 901",
  "CSEN 903",
  "HUMA 1001",
  "CSEN 1001",
  "CSEN 1002",
  "CSEN 1003",
  "MET 921",
] as const;

export const demoDmetRemaining10 = [
  "CSEN 401",
  "DMET 601",
  "DMET 901",
  "DMET 902",
  "DMET 904",
  "HUMA 1001",
  "DMET 1001",
  "DMET 1002",
  "DMET 1003",
  "MET 921",
] as const;

const allDemoCourses = [...curriculumFixtures, ...demoElectiveFixtures];

const visibleScheduleKeys = new Set([
  "advising-student",
  "advising-student-2",
  "advising-student-7",
  "advising-student-9",
  "advising-student-10",
  "advising-student-11",
  "advising-student-14",
]);

function getDemoGrade(fixtureKey: string, courseCode: string, index: number): string {
  if (fixtureKey === "advising-student") {
    if (courseCode === "CSEN 601") return "B";
    if (courseCode === "MATH 501") return "C";
  }
  if (fixtureKey === "advising-student-2") {
    if (courseCode === "CSEN 601") return "A";
  }
  if (fixtureKey === "advising-student-3") {
    if (courseCode === "CSEN 601") return "B";
    if (courseCode === "MATH 501") return "C";
    if (courseCode === "CSEN 602") return "A";
  }
  if (fixtureKey === "advising-student-10") {
    if (courseCode === "CSEN 601") return "B";
    if (courseCode === "MATH 501") return "A";
    if (courseCode === "CSEN 602") return "B";
  }
  const gradeScale = ["A", "B+", "B", "A-", "C+", "B-", "A+"];
  return gradeScale[index % gradeScale.length]!;
}

export function buildDemoCompletedCourses(
  fixtureKey: string,
  major: "CS" | "DMET",
  standing: "good-academic-standing" | "probation",
): { courseCode: string; grade: string }[] {
  const targetRemaining: readonly string[] =
    major === "CS" ? demoCsRemaining10 : demoDmetRemaining10;
  const majorCourse = major === "DMET" ? "DMET 502" : "CSEN 502";
  const scheduleCourses: string[] = visibleScheduleKeys.has(fixtureKey)
    ? standing === "good-academic-standing"
      ? ["MATH 501", "DMET 501", "CSEN 501", "CSEN 503", "CSEN 605", majorCourse]
      : ["MATH 501", "DMET 501", "CSEN 501", majorCourse]
    : [];

  const activeCurrentCourses =
    fixtureKey === "advising-student"
      ? scheduleCourses.filter((code) => code !== "MATH 501")
      : scheduleCourses;

  const majorAllCodes = allDemoCourses.filter((c) => c.majors.includes(major)).map((c) => c.code);

  const completedCodes = majorAllCodes.filter(
    (code) => !targetRemaining.includes(code) && !activeCurrentCourses.includes(code),
  );

  return completedCodes.map((courseCode, idx) => ({
    courseCode,
    grade: getDemoGrade(fixtureKey, courseCode, idx),
  }));
}

export async function provisionDemoProfiles(
  auth: Auth,
  mode: "create" | "delete",
  fixtures: readonly DemoUser[] = demoUsers,
) {
  if (mode === "create") await StudentProfile.init();
  const entries = await getTaggedDemoUsers(auth, fixtures);
  const advisors = entries.filter((entry) => entry.fixture.role === "advisor");
  const students = entries.filter((entry) => entry.fixture.role.endsWith("student"));
  for (const { fixture, user } of students) {
    // Stable student IDs even when a colliding untagged account is skipped.
    const index =
      fixture.key === "normal-student"
        ? 0
        : fixture.key === "advising-student"
          ? 1
          : fixture.key.startsWith("finance-demo-student-")
            ? 20000 + Number(fixture.key.split("-").at(-1))
            : Number(fixture.key.split("-").at(-1));
    const role = fixture.role;
    const advisor = advisors.length
      ? advisors[Math.max(0, index - 1) % advisors.length]?.user
      : null;
    if (mode === "delete") {
      await StudentProfile.deleteOne({ userId: user.id, seedTag });
      continue;
    }
    await StudentProfile.updateOne(
      { userId: user.id },
      {
        $setOnInsert: {
          userId: user.id,
          studentId:
            fixture.key === "normal-student-2"
              ? "64-10099"
              : fixture.key === "normal-student-3"
                ? "64-10194"
                : fixture.key === "marketplace-student-a"
                  ? "64-10191"
                  : fixture.key === "marketplace-student-b"
                    ? "64-10192"
                    : fixture.key === "marketplace-student-c"
                      ? "64-10193"
                      : `64-${10001 + index}`,
          faculty: "MET",
          major:
            fixture.key === "advising-student-13" || fixture.key.startsWith("marketplace-student-")
              ? "CS"
              : index % 2 === 0
                ? "CS"
                : "DMET",
          currentSemester: 5,
          academicStanding:
            fixture.key === "advising-student-13"
              ? "good-academic-standing"
              : index % 3 === 1
                ? "probation"
                : "good-academic-standing",
          gpa: fixture.key === "advising-student-13" ? 1.9 : index % 3 === 1 ? 3.8 : 1.9,
          studyGroup:
            fixture.key === "normal-student" || fixture.key === "marketplace-student-a"
              ? "1"
              : fixture.key === "normal-student-2" ||
                  fixture.key === "normal-student-3" ||
                  fixture.key === "marketplace-student-b"
                ? "2"
                : fixture.key === "marketplace-student-c"
                  ? "3"
                  : role === "advising-student"
                    ? `${Math.ceil(index / 2)}`
                    : null,
          enrollmentStatus: index === 5 ? "inactive" : "active",
          assignedAdvisorId: role === "advising-student" ? (advisor?.id ?? null) : null,
          advisingReasons:
            role === "normal-student" ? [] : [index % 3 === 1 ? "probation" : "failed-courses"],
          seedTag,
        },
      },
      { upsert: true, runValidators: true },
    );
    if (role === "advising-student") {
      await StudentProfile.updateOne(
        { userId: user.id, seedTag, studyGroup: null },
        { $set: { studyGroup: `${Math.ceil(index / 2)}` } },
      );
      const studentMajor: "CS" | "DMET" =
        fixture.key === "advising-student-13" ? "CS" : index % 2 === 0 ? "CS" : "DMET";
      const studentStanding: "good-academic-standing" | "probation" =
        fixture.key === "advising-student-13"
          ? "good-academic-standing"
          : index % 3 === 1
            ? "probation"
            : "good-academic-standing";
      const completedCourses = buildDemoCompletedCourses(
        fixture.key,
        studentMajor,
        studentStanding,
      );
      await StudentProfile.updateOne({ userId: user.id, seedTag }, { $set: { completedCourses } });
    }
  }
}

// Called inside demo timetable provisioning's transaction; existing term choices
// are preserved, including non-demo academic terms.
export async function attachDemoTerm(
  userId: string,
  academicTermId: string,
  session: ClientSession,
) {
  return StudentProfile.updateOne(
    { userId, seedTag, currentAcademicTermId: null },
    { $set: { currentAcademicTermId: academicTermId } },
    { session },
  );
}
