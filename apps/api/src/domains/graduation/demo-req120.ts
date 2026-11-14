import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import type { CreateGraduationPlanInput, GraduationPlanContext } from "./contract.js";
import { ExitExamRequest, GraduationPlan } from "./model.js";
import { graduationPlanService } from "./service.js";

// REQ-120 demo records. Plans are built by the real REQ-103 service so they pass
// the same academic validation a live submission re-runs. Each record carries the
// demo seed tag and is keyed by its student, so reruns never add a second copy and
// cleanup removes only these records.

type Season = "winter" | "spring" | "summer";
const seasons: Season[] = ["winter", "spring", "summer"];
const exampleSubmittedAt = new Date("2026-11-10T09:00:00.000Z");
const exampleExitExamRequestedAt = new Date("2026-11-11T09:00:00.000Z");

/**
 * Assigns every remaining course to the next Winter, Spring and Summer terms in
 * that order, respecting offering seasons, prerequisite order and the per-term
 * credit-hour allowance. Returns null when no such placement is found.
 */
export function buildCompleteDemoPlanTerms(
  context: GraduationPlanContext,
): CreateGraduationPlanInput["terms"] | null {
  const limit = context.student.allowedCreditHours ?? 24;
  const academicYear = context.availableTerms.at(-1)?.academicYear ?? "2026/2027";
  const satisfied = new Set(
    [...context.completedCourses, ...context.currentCourses].map((course) =>
      course.code.toUpperCase(),
    ),
  );
  const assigned = new Set<string>();
  const terms: CreateGraduationPlanInput["terms"] = [];
  for (const season of seasons) {
    const placed: string[] = [];
    let hours = 0;
    for (const course of context.remainingCourses) {
      const creditHours = course.creditHours ?? 0;
      if (assigned.has(course.code) || !course.offeringSeasons.includes(season)) continue;
      if (hours + creditHours > limit) continue;
      if (!course.prerequisites.every((prerequisite) => satisfied.has(prerequisite.toUpperCase())))
        continue;
      placed.push(course.code);
      assigned.add(course.code);
      hours += creditHours;
    }
    // Courses placed this term satisfy prerequisites only in later terms.
    for (const code of placed) satisfied.add(code.toUpperCase());
    if (placed.length > 0) terms.push({ season, academicYear, courseCodes: placed });
  }
  return assigned.size === context.remainingCourses.length && terms.length > 0 ? terms : null;
}

async function seedPlan(
  student: { userId: string; advisorUserId: string },
  status: "draft" | "submitted",
) {
  const existing = await GraduationPlan.findOne({ studentUserId: student.userId }).lean();
  if (existing) return existing.seedTag === demoSeedTag ? existing : null;
  const actor = { role: "advisor", id: student.advisorUserId };
  const context = await graduationPlanService.getPlanContext(student.userId, actor);
  const terms = buildCompleteDemoPlanTerms(context);
  if (!terms) {
    console.log(`Skipped REQ-120 demo graduation plan for ${context.student.studentId}.`);
    return null;
  }
  const plan = await graduationPlanService.createPlan(student.advisorUserId, {
    studentUserId: student.userId,
    terms,
  });
  return GraduationPlan.findOneAndUpdate(
    { _id: plan.id, status: "draft" },
    {
      $set: {
        seedTag: demoSeedTag,
        ...(status === "submitted" ? { status, submittedAt: exampleSubmittedAt } : {}),
      },
    },
    { returnDocument: "after" },
  ).lean();
}

/**
 * Creates the REQ-120 graduation demo records:
 * - a complete plan already submitted for `submitted` (the Coordinator can decide it),
 * - a complete private draft for `draft` that its Advisor can submit live,
 * - a pending exit-exam request for `exitExam`.
 */
export async function provisionReq120DemoGraduationRecords(students: {
  submitted: { userId: string; advisorUserId: string } | null;
  draft: { userId: string; advisorUserId: string } | null;
  exitExam: {
    userId: string;
    advisorUserId: string;
    courseCode: string;
  } | null;
}) {
  const submitted = students.submitted ? await seedPlan(students.submitted, "submitted") : null;
  const draft = students.draft ? await seedPlan(students.draft, "draft") : null;
  let exitExam = null;
  if (students.exitExam) {
    const { userId, advisorUserId, courseCode } = students.exitExam;
    await ExitExamRequest.updateOne(
      { seedTag: demoSeedTag, studentUserId: userId },
      {
        $setOnInsert: {
          studentUserId: userId,
          advisorUserId,
          courseCode,
          status: "pending",
          reason: `${courseCode} is offered only in Spring, and the student's graduation window has no remaining Spring placement.`,
          seedTag: demoSeedTag,
          createdAt: exampleExitExamRequestedAt,
          updatedAt: exampleExitExamRequestedAt,
        },
      },
      { upsert: true, runValidators: true, timestamps: false },
    );
    exitExam = await ExitExamRequest.findOne({
      seedTag: demoSeedTag,
      studentUserId: userId,
    }).lean();
  }
  return { submitted, draft, exitExam };
}

export async function deleteReq120DemoGraduationRecords(studentUserIds: readonly string[]) {
  if (studentUserIds.length === 0) return;
  const filter = { seedTag: demoSeedTag, studentUserId: { $in: [...studentUserIds] } };
  await GraduationPlan.deleteMany(filter);
  await ExitExamRequest.deleteMany(filter);
}
