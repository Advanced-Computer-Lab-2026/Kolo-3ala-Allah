import mongoose from "mongoose";
import {
  describeNoticeStudent,
  findActiveCoordinatorUserIds,
  findCoordinatorNoticeParties,
  type CoordinatorNoticeParties,
} from "../accounts/req120-coordinator-recipients.js";
import { notifications } from "../notifications/service.js";
import { ExtraHoursRequest } from "./model.js";

// REQ-120: coordinators are notified when an extra-hours request (REQ-83) needs
// their decision (REQ-87). Publishing shares the transaction that stores the
// request.
//
// Financial-reversal requests (REQ-102) are not produced on this branch: no
// cancelled-request state exists yet. See `.agent/follow-ups/sprint2-integration.md`.

type NotificationInput = Parameters<typeof notifications.publish>[0];

export const extraHoursRequestedType = "finance.extra-hours-requested";

export function extraHoursRequestedEventId(requestId: string) {
  return `finance:extra-hours:${requestId}:submitted`;
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function buildExtraHoursRequestedNotifications(
  input: {
    requestId: string;
    courseCodes: readonly string[];
    requestedHours: number;
    totalCost: number;
    requestedAt: Date;
    parties: CoordinatorNoticeParties;
  },
  recipientUserIds: readonly string[],
): NotificationInput[] {
  const advisor = input.parties.advisorName ?? "An advisor";
  const cost = `EGP ${input.totalCost.toLocaleString("en-US")}`;
  return recipientUserIds.map((recipientUserId) => ({
    eventId: extraHoursRequestedEventId(input.requestId),
    recipientUserId,
    type: extraHoursRequestedType,
    title: "Extra-hours request needs a decision",
    body: `${advisor} requested ${plural(input.requestedHours, "extra credit hour")} for ${describeNoticeStudent(input.parties.student)}: ${input.courseCodes.join(", ")} (${cost}). Approve or reject the request.`,
    occurredAt: input.requestedAt.toISOString(),
    // The Coordinator finds the request by student ID and decides it there (REQ-85, REQ-87).
    actionUrl: "/extra-hours",
    source: { area: "finance", entityId: input.requestId },
  }));
}

/**
 * REQ-83 + REQ-120: stores a pending extra-hours request and notifies every
 * active Coordinator in the same transaction.
 */
export async function createExtraHoursRequestWithCoordinatorNotice(doc: {
  studentUserId: string;
  advisorUserId: string;
  academicTermId: string;
  status: "pending";
  courses: { courseCode: string }[];
  requestedHours: number;
  totalCost: number;
  eligibilitySnapshot: {
    academicStanding: "good-academic-standing" | "probation" | null;
    currentCreditHours: number;
    standardAllowance: number | null;
    graduatingWithinOneYear: boolean;
    allowedExtraHours: number | null;
    requestedHours: number;
    resultingTotalHours: number;
    maximumTotalHours: number;
    absoluteMaximumHours: number;
    withinAbsoluteMaximum: boolean;
    eligible: boolean;
  };
}) {
  return mongoose.connection.transaction(async (session) => {
    const [request] = await ExtraHoursRequest.create([doc], { session });
    const id = request!._id.toString();
    const submittedAt = request!.createdAt ?? new Date();
    const recipients = await findActiveCoordinatorUserIds(session);
    if (recipients.length > 0) {
      const parties = await findCoordinatorNoticeParties(
        { studentUserId: doc.studentUserId, advisorUserId: doc.advisorUserId },
        session,
      );
      const events = buildExtraHoursRequestedNotifications(
        {
          requestId: id,
          courseCodes: doc.courses.map((course) => course.courseCode),
          requestedHours: doc.requestedHours,
          totalCost: doc.totalCost,
          requestedAt: submittedAt,
          parties,
        },
        recipients,
      );
      // Sequential: operations in one transaction session must not run concurrently.
      for (const event of events) await notifications.publish(event, { session });
    }
    return { id, submittedAt };
  });
}
