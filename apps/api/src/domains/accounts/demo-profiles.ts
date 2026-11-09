import type { Auth } from "../../infrastructure/auth.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { demoSeedTag, demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import type { ClientSession } from "mongoose";
import { StudentProfile } from "./model.js";

const seedTag = demoSeedTag;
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
          studentId: fixture.key === "normal-student-2" ? "64-10099" : `64-${10001 + index}`,
          faculty: "MET",
          major: fixture.key === "advising-student-13" ? "CS" : index % 2 === 0 ? "CS" : "DMET",
          currentSemester: 5,
          academicStanding:
            fixture.key === "advising-student-13"
              ? "good-academic-standing"
              : index % 3 === 1
                ? "probation"
                : "good-academic-standing",
          gpa: fixture.key === "advising-student-13" ? 1.9 : index % 3 === 1 ? 3.8 : 1.9,
          studyGroup:
            fixture.key === "normal-student"
              ? "1"
              : fixture.key === "normal-student-2"
                ? "2"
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
      if (fixture.key === "advising-student") {
        await StudentProfile.updateOne(
          { userId: user.id, seedTag, completedCourses: { $size: 0 } },
          {
            $set: {
              completedCourses: [
                { courseCode: "CSEN 601", grade: "B" },
                { courseCode: "MATH 501", grade: "C" },
              ],
            },
          },
        );
      }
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
