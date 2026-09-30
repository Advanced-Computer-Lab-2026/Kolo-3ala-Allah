import type { Auth } from "../../infrastructure/auth.js";
import { StudentProfile } from "./model.js";

const seedTag = "chronos-auth-demo-v1";
export async function provisionDemoProfiles(auth: Auth, mode: "create" | "delete") {
  const context = await auth.$context;
  const advisor = await context.internalAdapter.findUserByEmail("chronos.advisor@guc.edu.eg");
  for (const [index, role] of (["normal-student", "advising-student"] as const).entries()) {
    const found = await context.internalAdapter.findUserByEmail(
      `chronos.${role}@student.guc.edu.eg`,
    );
    if (!found || (found.user as { seedTag?: string }).seedTag !== seedTag) continue;
    if (mode === "delete") {
      await StudentProfile.deleteOne({ userId: found.user.id, seedTag });
      continue;
    }
    await StudentProfile.updateOne(
      { userId: found.user.id },
      {
        $setOnInsert: {
          userId: found.user.id,
          studentId: `64-1000${index + 1}`,
          faculty: "MET",
          major: index === 0 ? "CS" : "DMET",
          currentSemester: 5,
          academicStanding: index === 0 ? "good-academic-standing" : "probation",
          gpa: index === 0 ? 1.9 : 3.8,
          studyGroup: index === 0 ? "1" : null,
          assignedAdvisorId:
            role === "advising-student" &&
            (advisor?.user as { seedTag?: string } | undefined)?.seedTag === seedTag
              ? advisor!.user.id
              : null,
          advisingReasons: index === 0 ? [] : ["probation"],
          seedTag,
        },
      },
      { upsert: true, runValidators: true },
    );
  }
}
