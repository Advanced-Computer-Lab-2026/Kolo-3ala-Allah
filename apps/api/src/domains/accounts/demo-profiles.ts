import type { Auth } from "../../infrastructure/auth.js";
import { findTaggedDemoUser } from "../../infrastructure/demo-users.js";
import { StudentProfile } from "./model.js";

const seedTag = "chronos-auth-demo-v1";
export async function provisionDemoProfiles(auth: Auth, mode: "create" | "delete") {
  if (mode === "create") await StudentProfile.init();
  const advisor = await findTaggedDemoUser(auth, "advisor");
  for (const [index, role] of (["normal-student", "advising-student"] as const).entries()) {
    const user = await findTaggedDemoUser(auth, role);
    if (!user) continue;
    if (mode === "delete") {
      await StudentProfile.deleteOne({ userId: user.id, seedTag });
      continue;
    }
    await StudentProfile.updateOne(
      { userId: user.id },
      {
        $setOnInsert: {
          userId: user.id,
          studentId: `64-1000${index + 1}`,
          faculty: "MET",
          major: index === 0 ? "CS" : "DMET",
          currentSemester: 5,
          academicStanding: index === 0 ? "good-academic-standing" : "probation",
          gpa: index === 0 ? 1.9 : 3.8,
          studyGroup: index === 0 ? "1" : null,
          assignedAdvisorId: role === "advising-student" ? (advisor?.id ?? null) : null,
          advisingReasons: index === 0 ? [] : ["probation"],
          seedTag,
        },
      },
      { upsert: true, runValidators: true },
    );
  }
}
