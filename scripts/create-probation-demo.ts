import { connectDatabase, loadApiEnvironment } from "../apps/api/src/infrastructure/database.js";
import { createAuth } from "../apps/api/src/infrastructure/auth.js";
import {
  getTaggedDemoUsers,
  provisionDemoUsers,
} from "../apps/api/src/infrastructure/demo-users.js";
import { demoSeedTag, type DemoUser } from "../apps/api/src/infrastructure/demo-fixtures.js";
import { StudentProfile } from "../apps/api/src/domains/accounts/model.js";
import { AcademicTerm } from "../apps/api/src/domains/terms/model.js";
import { recordSemesterAcademicStanding } from "../apps/api/src/domains/accounts/probation-service.js";
import { ProbationWarningOutbox } from "../apps/api/src/domains/accounts/probation-notification-model.js";

loadApiEnvironment();
if (process.env.NODE_ENV === "production")
  throw new Error("Demo users cannot be created in production.");
const connection = await connectDatabase();
try {
  const terms = await AcademicTerm.find({
    academicYear: "2025/2026",
    season: { $in: ["winter", "spring"] },
    endsAt: { $lt: new Date() },
  })
    .sort({ startsAt: 1 })
    .lean();
  if (terms.length !== 2)
    throw new Error("Run pnpm demo:init first to create the historical demo terms.");

  const fixtures: DemoUser[] = [
    {
      key: "omar-probation",
      role: "advising-student",
      name: "Omar Metwally",
      email: "omar.metwally@student.guc.edu.eg",
    },
    { key: "noha-advisor", role: "advisor", name: "Noha Hamid", email: "noha.hamid@guc.edu.eg" },
  ];
  const auth = createAuth(connection);
  const context = await auth.$context;
  // Never adopt or modify existing non-demo identities at these addresses.
  for (const fixture of fixtures) {
    const existing = await context.internalAdapter.findUserByEmail(fixture.email!);
    if (
      existing &&
      ((existing.user as { seedTag?: string }).seedTag !== demoSeedTag ||
        (existing.user as { role?: string }).role !== fixture.role)
    ) {
      throw new Error(`Existing account ${fixture.email} is not a matching demo account.`);
    }
  }
  await provisionDemoUsers(auth, "create", process.env.SEED_USER_PASSWORD, fixtures);
  const entries = await getTaggedDemoUsers(auth, fixtures);
  const student = entries.find(({ fixture }) => fixture.role === "advising-student")!.user;
  const advisor = entries.find(({ fixture }) => fixture.role === "advisor")!.user;
  await StudentProfile.init();
  await StudentProfile.updateOne(
    { userId: student.id },
    {
      $setOnInsert: {
        userId: student.id,
        studentId: "64-10100",
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: "probation",
        gpa: 3.8,
        enrollmentStatus: "active",
        assignedAdvisorId: advisor.id,
        advisingReasons: ["probation"],
        seedTag: demoSeedTag,
      },
    },
    { upsert: true, runValidators: true },
  );
  // Use the production rule and outbox; reruns preserve delivery status.
  for (const term of terms)
    await recordSemesterAcademicStanding(student.id, term._id.toString(), "probation");
  const warning = await ProbationWarningOutbox.findOne({ studentUserId: student.id }).lean();
  console.log(`Student: ${student.email}; advisor: ${advisor.email}`);
  console.log(
    `Probation warning: ${warning?.status ?? "not queued"}. The API worker delivers pending warnings using configured SMTP.`,
  );
} finally {
  await connection.close();
}
