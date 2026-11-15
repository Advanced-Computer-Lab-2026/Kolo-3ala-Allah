import mongoose from "mongoose";
import type { Auth } from "../../infrastructure/auth.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { demoSeedTag, demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import { attachDemoTerm } from "../accounts/demo-profiles.js";
import { getStudentDetails, getScheduleStudent } from "../accounts/service.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings } from "../offerings/service.js";
import { acquireOfferingTermMutation, prepareOfferingTermMutation } from "../offerings/mutation.js";
import { synchronizeDemoSlotCounts } from "../offerings/demo-offerings.js";
import { StudentSchedule, ScheduleWorkflow, StandardScheduleTemplate } from "./model.js";
import { inspectAssignments } from "./validation.js";
import type { ScheduleAction } from "./contract.js";

const scenarios = [
  "review-ready",
  "processed",
  "incomplete",
  "reopened",
  "not-started",
  "private",
  "pending-approval",
  "stale",
  "review-ready",
  "processed",
] as const;

export async function provisionDemoSchedules(
  auth: Auth,
  mode: "create" | "delete",
  termId?: string,
  offerings: Awaited<ReturnType<typeof getTermOfferings>> = [],
  fixtures: readonly DemoUser[] = demoUsers,
) {
  await Promise.all([
    StudentSchedule.init(),
    ScheduleWorkflow.init(),
    StandardScheduleTemplate.init(),
  ]);
  const entries = await getTaggedDemoUsers(auth, fixtures);
  const coordinator = entries.find((entry) => entry.fixture.role === "coordinator")?.user;
  if (mode === "create" && termId) await prepareOfferingTermMutation(termId);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (mode === "delete") {
        const protectedTemplates = await StudentSchedule.distinct("standardTemplateId", {
          seedTag: { $ne: demoSeedTag },
        }).session(session);
        await StudentSchedule.deleteMany({ seedTag: demoSeedTag }, { session });
        await ScheduleWorkflow.deleteMany({ seedTag: demoSeedTag }, { session });
        await StandardScheduleTemplate.deleteMany(
          {
            seedTag: demoSeedTag,
            _id: {
              $nin: protectedTemplates.filter((id) => id && mongoose.Types.ObjectId.isValid(id)),
            },
          },
          { session },
        );
      } else if (termId && coordinator) {
        await acquireOfferingTermMutation(termId, session);
        // Read revisions under the same lock/transaction as assignments and seat accounting.
        const currentOfferings = await getTermOfferings(
          termId,
          offerings.map((o) => o.courseCode),
          session,
        );
        const courses = await getCoursesByCodes(
          currentOfferings.map((o) => o.courseCode),
          session,
        );
        for (const { fixture, user } of entries.filter((e) => e.fixture.role.endsWith("student"))) {
          const profile = await getStudentDetails(user.id);
          if (!profile) continue;
          const context = await getScheduleStudent(user.id);
          if (context?.currentAcademicTermId && context.currentAcademicTermId !== termId) continue;
          await attachDemoTerm(user.id, termId, session);
          // Existing schedules and workflow actions are never rewritten on reruns.
          if (
            (await StudentSchedule.exists({
              studentUserId: user.id,
              academicTermId: termId,
            }).session(session)) ||
            (await ScheduleWorkflow.exists({
              studentUserId: user.id,
              academicTermId: termId,
            }).session(session))
          )
            continue;
          const number =
            fixture.key === "advising-student" ? 1 : Number(fixture.key.split("-").at(-1));
          const scenario =
            fixture.scheduleScenario ??
            (fixture.role === "normal-student" ? "processed" : scenarios[number - 1]!);
          if (scenario === "not-started") continue;
          const normal = fixture.role === "normal-student";
          const normalGroupNumber = fixture.key === "normal-student-2" ? "2" : normal ? "1" : null;
          const majorCourse = profile.major === "DMET" ? "DMET 502" : "CSEN 502";
          const requiredCourseCodes =
            normal || profile.academicStanding === "good-academic-standing"
              ? ["MATH 501", "DMET 501", "CSEN 501", "CSEN 503", "CSEN 605", majorCourse]
              : ["MATH 501", "DMET 501", "CSEN 501", majorCourse];
          const selected = requiredCourseCodes.map((code) =>
            currentOfferings.find((o) => o.courseCode === code),
          );
          if (selected.some((o) => !o)) continue;
          const completeAssignments = selected.map((o) => ({
            courseCode: o!.courseCode,
            offeringRevision: o!.revision,
            slotIds: o!.slots.filter((s) => s.groupNumber === "1").map((s) => s.id),
          }));
          const alternateGroupAssignments = selected.map((o) => ({
            courseCode: o!.courseCode,
            offeringRevision: o!.revision,
            slotIds: o!.slots.filter((s) => s.groupNumber === "2").map((s) => s.id),
          }));
          const assignments =
            fixture.scheduleScenario === "req76-slot-assignment"
              ? selected.map((offering) => ({
                  courseCode: offering!.courseCode,
                  offeringRevision: offering!.revision,
                  slotIds: [],
                }))
              : structuredClone(
                  normalGroupNumber === "2" ? alternateGroupAssignments : completeAssignments,
                );
          if (scenario === "incomplete") assignments.at(-1)!.slotIds.pop();
          let standardTemplateId: string | null = null;
          if (normal) {
            const template = await StandardScheduleTemplate.findOneAndUpdate(
              {
                academicTermId: termId,
                major: profile.major,
                semester: profile.currentSemester,
                groupNumber: "1",
              },
              {
                $setOnInsert: {
                  academicTermId: termId,
                  major: profile.major,
                  semester: profile.currentSemester,
                  groupNumber: "1",
                  published: true,
                  assignments: completeAssignments,
                  seedTag: demoSeedTag,
                },
              },
              { upsert: true, returnDocument: "after", session, runValidators: true },
            );
            if (template?.seedTag !== demoSeedTag) continue;
            const group2Template = await StandardScheduleTemplate.findOneAndUpdate(
              {
                academicTermId: termId,
                major: profile.major,
                semester: profile.currentSemester,
                groupNumber: "2",
              },
              {
                $setOnInsert: {
                  academicTermId: termId,
                  major: profile.major,
                  semester: profile.currentSemester,
                  groupNumber: "2",
                  published: true,
                  assignments: alternateGroupAssignments,
                  seedTag: demoSeedTag,
                },
              },
              { upsert: true, returnDocument: "after", session, runValidators: true },
            );
            if (normalGroupNumber === "2") {
              if (group2Template?.seedTag !== demoSeedTag) continue;
              standardTemplateId = group2Template._id.toString();
            } else {
              standardTemplateId = template._id.toString();
            }
          }
          const now = new Date();
          const inspected = inspectAssignments(
            termId,
            requiredCourseCodes,
            assignments,
            courses,
            currentOfferings,
          );
          if (fixture.scheduleScenario === "review-ready" || fixture.scheduleScenario === "draft") {
            if (inspected.issues.length)
              throw new Error(
                `Refusing to provision ${fixture.key}: ${inspected.issues.join(" ")}`,
              );
            for (const assignment of assignments) {
              const offering = currentOfferings.find(
                (o) => o.courseCode === assignment.courseCode,
              )!;
              if (
                offering.slots.some(
                  (s) =>
                    assignment.slotIds.includes(s.id) &&
                    s.assignedStudentCount >= s.maximumCapacity,
                )
              )
                throw new Error(
                  `No seat remains for ${assignment.courseCode}. No schedule/workflow was created.`,
                );
            }
          }
          const [record] = await StudentSchedule.create(
            [
              {
                studentUserId: user.id,
                academicTermId: termId,
                kind: normal ? "standard" : "advising",
                revision: scenario === "stale" || scenario === "reopened" ? 2 : 1,
                standardTemplateId,
                groupNumber: normalGroupNumber,
                requiredCourseCodes,
                assignments,
                validation: {
                  revision: 1,
                  checkedAt: now,
                  checkedBy: coordinator.id,
                  blockingIssues: inspected.issues,
                },
                seedTag: demoSeedTag,
              },
            ],
            { session },
          );
          const actions: ScheduleAction[] = normal
            ? ["schedule-assigned"]
            : scenario === "incomplete" ||
                scenario === "private" ||
                scenario === "draft" ||
                scenario === "req76-slot-assignment"
              ? ["draft"]
              : scenario === "reopened"
                ? ["draft", "ready-for-student-review", "processed", "reopened"]
                : scenario === "processed"
                  ? ["draft", "ready-for-student-review", "processed"]
                  : scenario === "pending-approval"
                    ? ["draft", "ready-for-student-review", "pending-approval"]
                    : ["draft", "ready-for-student-review"];
          await ScheduleWorkflow.create(
            [
              {
                studentUserId: user.id,
                academicTermId: termId,
                seedTag: demoSeedTag,
                actions: actions.map((action, index) => ({
                  action,
                  occurredAt: new Date(now.getTime() + index),
                  actorUserId: coordinator.id,
                  actorRole: "coordinator",
                  sourceId: record!.id,
                  revision: action === "reopened" ? 2 : 1,
                })),
              },
            ],
            { session },
          );
        }
      }
      // Count persisted assignments, including incomplete drafts, in the same
      // transaction as schedule creation/removal and workflow events.
      const schedules = await StudentSchedule.find({}).session(session).lean();
      await synchronizeDemoSlotCounts(schedules, session);
    });
  } finally {
    await session.endSession();
  }
}

export async function getProtectedDemoReferences() {
  const records = await StudentSchedule.find({ seedTag: { $ne: demoSeedTag } }).lean();
  const templates = await StandardScheduleTemplate.find().lean();
  const workflows = await ScheduleWorkflow.find({ seedTag: { $ne: demoSeedTag } }).lean();
  return {
    termIds: [...new Set([...records, ...templates, ...workflows].map((r) => r.academicTermId))],
    courseCodes: [
      ...new Set([...records, ...templates].flatMap((r) => r.assignments.map((a) => a.courseCode))),
    ],
  };
}
