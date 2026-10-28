import { getPendingMandatoryRemovals } from "../advising/service.js";
import { getAccountIdentity, getAllStudents, getScheduleStudent } from "../accounts/service.js";
import { getStudentSwapActivity } from "../requests/activity-service.js";
import { ScheduleWorkflow } from "./model.js";

const blockers: Record<string, string> = {
  "not-assigned": "Schedule assignment",
  "not-started": "Draft schedule",
  draft: "Complete and release draft",
  "ready-for-student-review": "Student review",
  "change-request-pending": "Change request decision",
  "pending-approval": "Approval",
  "awaiting-payment-choice": "Payment choice",
  "ready-to-process": "Schedule processing",
  reopened: "Complete and release draft",
  "swap-request-open": "Matching student",
};

export async function getPendingWork() {
  const students = await getAllStudents();
  return Promise.all(
    students.map(async (student) => {
      const context = await getScheduleStudent(student.id);
      const swaps =
        student.studentType === "normal-student"
          ? await getStudentSwapActivity(student.id, context?.currentAcademicTermId ?? null)
          : [];
      const removals =
        student.studentType === "advising-student"
          ? await getPendingMandatoryRemovals(student.id)
          : [];
      const latest = swaps[0];
      const swapStatus =
        latest &&
        (
          {
            Open: "swap-request-open",
            Completed: "swap-completed",
            Withdrawn: "swap-withdrawn",
            Expired: "swap-expired",
          } as const
        )[latest.status as "Open" | "Completed" | "Withdrawn" | "Expired"];
      const status =
        swapStatus &&
        (!student.schedule.updatedAt || latest.updatedAt >= student.schedule.updatedAt)
          ? swapStatus
          : student.schedule.status;
      return {
        ...student,
        schedule: {
          status,
          blockingStep: blockers[status] ?? null,
          updatedAt: status === swapStatus ? latest!.updatedAt : student.schedule.updatedAt,
        },
        requests: [
          ...swaps.map((swap) => ({
            type: "Whole-schedule swap",
            status: swap.status,
            detail: `Desired groups: ${swap.desiredGroups.join(", ")}`,
            updatedAt: swap.updatedAt,
          })),
          ...removals,
        ],
        workCategory:
          (
            {
              "change-request-pending": "Advising change request",
              "pending-approval": "Advising approval",
              "awaiting-payment-choice": "Payment choice",
            } as Record<string, string>
          )[status] ?? null,
      };
    }),
  );
}

export async function getScheduleHistory(studentUserId?: string) {
  const students = (await getAllStudents({ studentType: "advising-student" })).filter(
    (student) => !studentUserId || student.id === studentUserId,
  );
  const byId = new Map(students.map((student) => [student.id, student]));
  const workflows = await ScheduleWorkflow.find({
    studentUserId: { $in: [...byId.keys()] },
    "actions.action": { $in: ["processed", "reopened"] },
  }).lean();
  const ids = [
    ...new Set(
      workflows.flatMap((flow) =>
        flow.actions
          .filter((action) => action.action === "processed" || action.action === "reopened")
          .map((action) => action.actorUserId),
      ),
    ),
  ];
  const actors = new Map(
    await Promise.all(ids.map(async (id) => [id, await getAccountIdentity(id)] as const)),
  );
  return workflows
    .flatMap((flow) =>
      flow.actions
        .filter((action) => action.action === "processed" || action.action === "reopened")
        .map((action) => {
          const actor = actors.get(action.actorUserId);
          const student = byId.get(flow.studentUserId)!;
          return {
            studentUserId: flow.studentUserId,
            studentId: student.studentId,
            studentName: student.fullName,
            action: action.action as "processed" | "reopened",
            revision: action.revision ?? null,
            staffName: action.actorName ?? actor?.fullName ?? null,
            staffEmail: action.actorEmail ?? actor?.email ?? null,
            staffRole: action.actorRole ?? null,
            occurredAt: action.occurredAt.toISOString(),
            reason: action.reason ?? null,
          };
        }),
    )
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}
