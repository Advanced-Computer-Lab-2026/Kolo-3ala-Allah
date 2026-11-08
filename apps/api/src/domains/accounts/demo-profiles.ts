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
          major: index % 2 === 0 ? "CS" : "DMET",
          currentSemester: 5,
          academicStanding: index % 3 === 1 ? "probation" : "good-academic-standing",
          gpa: index % 3 === 1 ? 3.8 : 1.9,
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
        // Mohamed Salah has 10 remaining courses in his graduation plan:
        // AS 102, COMM 401, CPS 402, CSEN 102, CSEN 202, CSEN 301,
        // CSEN 401, CSEN 403, CSEN 503, CSEN 602.
        // All other DMET curriculum courses are marked as completed.
        await StudentProfile.updateOne(
          { userId: user.id, seedTag, completedCourses: { $size: 0 } },
          {
            $set: {
              currentSemester: 9,
              completedCourses: [
                { courseCode: "MATH 103", grade: "B+" },
                { courseCode: "CHEMp 102", grade: "A-" },
                { courseCode: "CHEMt 102", grade: "B" },
                { courseCode: "PHYS 101", grade: "B" },
                { courseCode: "EDPT 201", grade: "A" },
                { courseCode: "MATH 203", grade: "B-" },
                { courseCode: "PHYS 202", grade: "C+" },
                { courseCode: "ENGD 301", grade: "B+" },
                { courseCode: "ELCT 201", grade: "B" },
                { courseCode: "MATH 301", grade: "B" },
                { courseCode: "PHYSp 301", grade: "A-" },
                { courseCode: "PHYSt 301", grade: "B-" },
                { courseCode: "ELCT 301", grade: "C+" },
                { courseCode: "MATH 401", grade: "B" },
                { courseCode: "CSIS 402", grade: "B+" },
                { courseCode: "ELCT 401", grade: "B-" },
                { courseCode: "MATH 501", grade: "C" },
                { courseCode: "DMET 501", grade: "B+" },
                { courseCode: "CSEN 501", grade: "B" },
                { courseCode: "CSEN 605", grade: "A-" },
                { courseCode: "DMET 502", grade: "B" },
                { courseCode: "CSEN 601", grade: "B" },
                { courseCode: "MNGT 601", grade: "A" },
                { courseCode: "DMET 602", grade: "B+" },
                { courseCode: "DMET 601", grade: "B" },
                { courseCode: "DMET 603", grade: "C+" },
                { courseCode: "CSEN 701", grade: "B-" },
                { courseCode: "DMET 702", grade: "B+" },
                { courseCode: "DMET 703", grade: "B" },
                { courseCode: "DMET 704", grade: "B-" },
                { courseCode: "DMET 706", grade: "A-" },
                { courseCode: "DMET 901", grade: "B" },
                { courseCode: "DMET 902", grade: "B+" },
                { courseCode: "DMET 904", grade: "B" },
                { courseCode: "HUMA 1001", grade: "A" },
                { courseCode: "DMET 1001", grade: "B+" },
                { courseCode: "DMET 1002", grade: "B" },
                { courseCode: "DMET 1003", grade: "B-" },
                { courseCode: "SM 101", grade: "A" },
                { courseCode: "RPW 401", grade: "B+" },
                { courseCode: "DE 101", grade: "B" },
                { courseCode: "DE 202", grade: "B-" },
                { courseCode: "DE 303", grade: "C+" },
                { courseCode: "DE 404", grade: "B" },
                { courseCode: "COMM 401", grade: "B" },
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
