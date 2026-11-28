import type { Auth } from "../../infrastructure/auth.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import { AcademicTerm } from "../terms/model.js";
import { AcademicStandingHistory } from "./probation-model.js";
import { ProbationWarningOutbox } from "./probation-notification-model.js";
import { recordSemesterAcademicStanding } from "./probation-service.js";

// Historical terms are seeded by the transcript demo; they have already ended, so their
// standing can be recorded.
export const demoProbationTermKeys = ["winter-2024", "winter-2025", "spring-2026"] as const;
export type DemoProbationTermKey = (typeof demoProbationTermKeys)[number];

export const demoProbationTermIdentities: Record<
  DemoProbationTermKey,
  { academicYear: string; season: "winter" | "spring" }
> = {
  "winter-2024": { academicYear: "2024/2025", season: "winter" },
  "winter-2025": { academicYear: "2025/2026", season: "winter" },
  "spring-2026": { academicYear: "2025/2026", season: "spring" },
};

type DemoRecording = {
  term: DemoProbationTermKey;
  standing: "good-academic-standing" | "probation";
};

export type DemoProbationScenario = {
  studentKey: string;
  // Recorded in this order, which is the order a staff member enters them.
  recordings: DemoRecording[];
  // Terms that should hold a queued warning once every recording is made.
  expectedWarningTerms: DemoProbationTermKey[];
};

export const demoProbationScenarios: DemoProbationScenario[] = [
  {
    // Out of order: the second consecutive probation term is recorded before the first.
    studentKey: "advising-student-15",
    recordings: [
      { term: "spring-2026", standing: "probation" },
      { term: "winter-2025", standing: "probation" },
    ],
    expectedWarningTerms: ["spring-2026"],
  },
  {
    // Out of order: the later term is recorded first, then the earlier one.
    studentKey: "advising-student-16",
    recordings: [
      { term: "winter-2025", standing: "probation" },
      { term: "winter-2024", standing: "probation" },
    ],
    expectedWarningTerms: ["winter-2025"],
  },
  {
    // A third consecutive probation term: only the second term warns the student.
    studentKey: "advising-student-17",
    recordings: [
      { term: "winter-2024", standing: "probation" },
      { term: "winter-2025", standing: "probation" },
      { term: "spring-2026", standing: "probation" },
    ],
    expectedWarningTerms: ["winter-2025"],
  },
];

const demoProbationFixtures: DemoUser[] = demoUsers.filter((user) =>
  demoProbationScenarios.some((scenario) => scenario.studentKey === user.key),
);

export async function provisionDemoProbation(auth: Auth, mode: "create" | "delete") {
  const students = await getTaggedDemoUsers(auth, demoProbationFixtures);
  if (mode === "delete") {
    const studentUserIds = students.map((entry) => entry.user.id);
    await AcademicStandingHistory.deleteMany({ studentUserId: { $in: studentUserIds } });
    await ProbationWarningOutbox.deleteMany({ studentUserId: { $in: studentUserIds } });
    return;
  }

  const termIds = new Map<DemoProbationTermKey, string>();
  for (const key of demoProbationTermKeys) {
    const term = await AcademicTerm.findOne(demoProbationTermIdentities[key]).lean();
    if (!term) throw new Error(`Demo probation term ${key} is missing; seed transcripts first.`);
    termIds.set(key, term._id.toString());
  }

  for (const { fixture, user } of students) {
    const scenario = demoProbationScenarios.find((entry) => entry.studentKey === fixture.key);
    if (!scenario) continue;
    // Sequential on purpose: each recording must see the ones before it.
    for (const recording of scenario.recordings) {
      await recordSemesterAcademicStanding(
        user.id,
        termIds.get(recording.term)!,
        recording.standing,
      );
    }
  }
}
