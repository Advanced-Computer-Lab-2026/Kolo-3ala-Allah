import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag, demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { StudentProfile } from "../accounts/model.js";
import { getAcademicHistory } from "../advising/academic-history-service.js";
import { extraCreditHoursService } from "../finance/extra-credit-hours.js";
import { ExtraHoursRequest } from "../finance/model.js";
import {
  extraHoursDecidedNotification,
  extraHoursDeferredNotification,
  extraHoursPaidNotification,
  gatewayPaymentFailedNotification,
} from "../finance/req117-notifications.js";
import { ExitExamRequest, GraduationPlan } from "../graduation/model.js";
import {
  exitExamDecidedNotification,
  graduationPlanAcceptedNotification,
} from "../graduation/req117-notifications.js";
import { SwapRequest } from "../requests/model.js";
import {
  slotChangeDecidedNotification,
  swapCompletedNotifications,
  swapOpenedNotification,
} from "../requests/req117-notifications.js";
import { requestsService } from "../requests/service.js";
import { Notification } from "./model.js";
import { req117NotificationTypes, type StudentNotification } from "./req117-notifications.js";
import { notifications } from "./service.js";

/**
 * REQ-117 demo. Seeds one illustrative notification per implemented event type, built by
 * the producers' own notification builders, and the pending records that let each trigger
 * be performed live with demo accounts. Reruns add only what is missing.
 */
export const req117DemoExampleRecipients = {
  normal: "normal-student-2",
  advising: "advising-student-7",
} as const;
/** Live fixtures: who owns each record a staff member or student can act on. */
export const req117DemoLiveFixtures = {
  swapRequester: "normal-student",
  swapCompleter: "normal-student-2",
  extraHoursStudent: "advising-student-9",
  graduationPlanStudent: "advising-student-9",
  // REQ-120's demo seeds Hana Khaled's pending CSEN 603 exit-exam request
  // (graduation/demo-req120.ts). REQ-117 reuses it for the live decision, so Dina
  // stays free for REQ-120's live exit-exam request.
  exitExamStudent: "advising-student-8",
} as const;
/**
 * REQ-120 Coordinator notices produced by REQ-117's own live fixtures: the pending
 * extra-hours request is created through the REQ-83 service, which notifies every
 * active Coordinator. Demo count assertions add this to REQ-120's examples.
 */
export const req117DemoCoordinatorNoticeCount = 1;
export const req117DemoExamplePrefix = "chronos-demo-req117-v1-";
const pendingExtraHoursKey = "req117-pending-decision";
const campusPaymentReference = "sandbox_8a046481c86a4a4d8f5e0193";

function demoExample(event: StudentNotification): StudentNotification {
  return {
    ...event,
    eventId: `${req117DemoExamplePrefix}${event.type}`,
  };
}

export function req117DemoExampleEvents(recipients: {
  normalUserId?: string | null | undefined;
  advisingUserId?: string | null | undefined;
}): StudentNotification[] {
  const occurredAt = new Date("2026-11-10T08:00:00.000Z");
  const events: StudentNotification[] = [];
  const { normalUserId, advisingUserId } = recipients;
  if (normalUserId) {
    events.push(
      swapOpenedNotification({
        requestId: "demo-swap-request",
        requesterUserId: normalUserId,
        currentGroup: "2",
        desiredGroups: ["1", "3"],
        occurredAt,
      }),
      swapCompletedNotifications({
        requestId: "demo-swap-request",
        requesterUserId: normalUserId,
        requesterPreviousGroup: "2",
        completerUserId: "demo-completing-student",
        completerPreviousGroup: "1",
        occurredAt,
      })[0]!,
    );
  }
  if (advisingUserId) {
    const request = {
      id: "demo-extra-hours-request",
      studentUserId: advisingUserId,
      courses: [{ courseCode: "CSEN 605", creditHours: 4 }],
      totalCost: 3200,
    };
    events.push(
      slotChangeDecidedNotification({
        requestId: "demo-slot-change-request",
        studentUserId: advisingUserId,
        status: "Approved",
        courseCode: "CSEN 501",
        componentType: "lab",
        currentSlot: {
          courseCode: "CSEN 501",
          component: "lab",
          groupNumber: "1",
          day: 0,
          startTime: "08:30",
          endTime: "10:00",
        },
        replacementSlot: {
          courseCode: "CSEN 501",
          component: "lab",
          groupNumber: "2",
          day: 2,
          startTime: "10:15",
          endTime: "11:45",
        },
        responseNote: "Moved to the lab group that matches your day off.",
        occurredAt,
      }),
      extraHoursDecidedNotification({
        request,
        decision: "approved",
        responseNote: "Approved within your credit-hour limit.",
        decidedAt: occurredAt,
      }),
      gatewayPaymentFailedNotification({ request, status: "cancelled", attempt: 1, occurredAt }),
      extraHoursPaidNotification({
        request,
        method: "gateway",
        paymentReference: campusPaymentReference,
        paidAt: occurredAt,
      }),
      extraHoursDeferredNotification({
        request,
        chargeId: "demo-deferred-charge",
        installmentDueAt: new Date("2026-12-15T00:00:00.000Z"),
        confirmedAt: occurredAt,
      }),
      graduationPlanAcceptedNotification({
        _id: "demo-graduation-plan",
        studentUserId: advisingUserId,
        status: "accepted",
        terms: [{}, {}, {}],
        totalCreditHours: 48,
        responseNote: "The plan fits within one year.",
        decidedAt: occurredAt,
      })!,
      exitExamDecidedNotification({
        _id: "demo-exit-exam-request",
        studentUserId: advisingUserId,
        courseCode: "CSEN 603",
        status: "approved",
        responseNote: "CSEN 603 is not offered before your expected graduation.",
        decidedAt: occurredAt,
      })!,
    );
  }
  return events.map(demoExample);
}

/** Example notifications provisioned for a given fixture set. */
export function req117DemoExampleCount(fixtures: readonly DemoUser[] = demoUsers) {
  const keys = new Set(fixtures.map((fixture) => fixture.key));
  return req117DemoExampleEvents({
    normalUserId: keys.has(req117DemoExampleRecipients.normal) ? "normal" : null,
    advisingUserId: keys.has(req117DemoExampleRecipients.advising) ? "advising" : null,
  }).length;
}

type DemoEntry = Awaited<ReturnType<typeof getTaggedDemoUsers>>[number];
function warn(step: string, error: unknown) {
  console.log(`Skipped REQ-117 demo ${step}: ${error instanceof Error ? error.message : error}`);
}

async function provisionOpenSwap(requester: DemoEntry | undefined) {
  if (!requester) return;
  const profile = await StudentProfile.findOne({ userId: requester.user.id, seedTag: demoSeedTag })
    .select("_id")
    .lean();
  // Never recreate after the demo swap was completed or withdrawn.
  if (!profile || (await SwapRequest.exists({ requester: profile._id }))) return;
  try {
    // REQ-35 path: also publishes the requester's real "swap opened" notification.
    await requestsService.createSwapRequest(
      { ...requester.user, role: "normal-student" },
      { desiredGroups: ["2"] },
    );
  } catch (error) {
    warn("open swap request", error);
  }
}

async function assignedAdvisorId(userId: string) {
  return (
    (
      await StudentProfile.findOne({ userId, seedTag: demoSeedTag })
        .select("assignedAdvisorId")
        .lean()
    )?.assignedAdvisorId ?? null
  );
}

async function provisionPendingExtraHours(student: DemoEntry | undefined) {
  if (!student) return;
  const userId = student.user.id;
  const existing = await ExtraHoursRequest.findOne({
    studentUserId: userId,
    demoKey: pendingExtraHoursKey,
  })
    .select("_id eligibilitySnapshot")
    .lean();
  if (existing?.eligibilitySnapshot) return;
  // Recreate through REQ-83 when a tagged demo row lacks the required snapshot.
  if (existing) {
    await ExtraHoursRequest.deleteOne({ _id: existing._id, studentUserId: userId });
  }
  const advisorId = await assignedAdvisorId(userId);
  if (!advisorId) return;
  const advisor = { id: advisorId, role: "advisor" };
  try {
    // REQ-83 path, so the Coordinator's REQ-87 revalidation sees a consistent quote.
    const context = await extraCreditHoursService.getContext(advisor, userId);
    const room = (context.maximumTotalHours ?? 0) - context.currentCreditHours;
    const course = context.courses
      .filter((candidate) => candidate.creditHours <= room)
      .sort((left, right) => right.creditHours - left.creditHours)[0];
    if (!course) return;
    const created = await extraCreditHoursService.createRequest(advisor, {
      studentId: userId,
      courseCodes: [course.courseCode],
      requestedHours: course.creditHours,
    });
    await ExtraHoursRequest.updateOne(
      { _id: created.id, studentUserId: userId },
      { $set: { seedTag: demoSeedTag, demoKey: pendingExtraHoursKey } },
    );
  } catch (error) {
    warn("pending extra-hours request", error);
  }
}

async function provisionSubmittedPlan(student: DemoEntry | undefined) {
  if (!student) return;
  const userId = student.user.id;
  if (await GraduationPlan.exists({ studentUserId: userId, seedTag: demoSeedTag })) return;
  const advisorUserId = await assignedAdvisorId(userId);
  const history = await getAcademicHistory(userId);
  if (!advisorUserId || !history) return;
  // Illustrative submitted plan for the Coordinator's REQ-113 decision. Demo students in
  // semester 5 have more than a year of remaining courses, so this is seeded directly
  // rather than through the REQ-106 completeness check.
  const maxCreditHours = 21;
  const seasons = [
    { season: "spring", academicYear: "2026/2027" },
    { season: "summer", academicYear: "2026/2027" },
    { season: "winter", academicYear: "2027/2028" },
  ] as const;
  const used = new Set<string>();
  const plannedTerms = seasons.map(({ season, academicYear }) => {
    const courseCodes: string[] = [];
    let totalCreditHours = 0;
    for (const course of history.remainingCourses) {
      const hours = course.creditHours ?? 0;
      if (
        used.has(course.code) ||
        !course.offeringSeasons.includes(season) ||
        totalCreditHours + hours > maxCreditHours
      )
        continue;
      used.add(course.code);
      courseCodes.push(course.code);
      totalCreditHours += hours;
    }
    return { termId: null, season, academicYear, courseCodes, totalCreditHours, maxCreditHours };
  });
  const terms = plannedTerms.filter((term) => term.courseCodes.length > 0);
  if (terms.length === 0) return;
  await GraduationPlan.create({
    studentUserId: userId,
    advisorUserId,
    status: "submitted",
    terms,
    totalCreditHours: terms.reduce((total, term) => total + term.totalCreditHours, 0),
    submittedAt: new Date("2026-11-12T09:00:00.000Z"),
    seedTag: demoSeedTag,
  });
}

export async function provisionDemoReq117(auth: Auth, mode: "create" | "delete") {
  const entries = await getTaggedDemoUsers(auth);
  const byKey = new Map(entries.map((entry) => [entry.fixture.key, entry]));
  const userIds = entries.map((entry) => entry.user.id);
  if (mode === "delete") {
    // Seeded examples plus live REQ-117 events in demo inboxes; other users are untouched.
    await Notification.deleteMany({
      recipientUserId: { $in: userIds },
      $or: [
        { eventId: { $regex: `^${req117DemoExamplePrefix}` } },
        { type: { $in: [...req117NotificationTypes] } },
      ],
    });
    const demoProfiles = await StudentProfile.find({
      userId: { $in: userIds },
      seedTag: demoSeedTag,
    })
      .select("_id")
      .lean();
    // Includes swaps opened live by demo students; their profiles are deleted next.
    await SwapRequest.deleteMany({ requester: { $in: demoProfiles.map((p) => p._id) } });
    await GraduationPlan.deleteMany({ studentUserId: { $in: userIds }, seedTag: demoSeedTag });
    await ExitExamRequest.deleteMany({ studentUserId: { $in: userIds }, seedTag: demoSeedTag });
    await ExtraHoursRequest.deleteMany({
      studentUserId: { $in: userIds },
      seedTag: demoSeedTag,
      demoKey: pendingExtraHoursKey,
    });
    return;
  }

  for (const event of req117DemoExampleEvents({
    normalUserId: byKey.get(req117DemoExampleRecipients.normal)?.user.id,
    advisingUserId: byKey.get(req117DemoExampleRecipients.advising)?.user.id,
  })) {
    await notifications.publish(event);
    const legacyBody = event.body.replace(campusPaymentReference, "sandbox_demo_reference");
    await Notification.updateOne(
      {
        recipientUserId: event.recipientUserId,
        eventId: event.eventId,
        body: { $in: [legacyBody, `${legacyBody} (Demo example notification.)`], $ne: event.body },
      },
      { $set: { body: event.body } },
      { timestamps: false },
    );
  }

  // The live swap needs a second normal student in the other group.
  if (byKey.has(req117DemoLiveFixtures.swapCompleter))
    await provisionOpenSwap(byKey.get(req117DemoLiveFixtures.swapRequester));
  await provisionPendingExtraHours(byKey.get(req117DemoLiveFixtures.extraHoursStudent));
  await provisionSubmittedPlan(byKey.get(req117DemoLiveFixtures.graduationPlanStudent));
}
