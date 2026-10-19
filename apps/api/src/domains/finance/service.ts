import mongoose, { type ClientSession, Types } from "mongoose";
import type {
  ConfirmInstallmentResponse,
  DeferredChargeView,
  ExtraHoursRequestView,
  WalletSummary,
} from "./contract.js";
import { DeferredCharge, ExtraHoursRequest, WalletTransaction } from "./model.js";
import { StudentProfile } from "../accounts/model.js";
import { ScheduleWorkflow, StudentSchedule } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { notifications } from "../notifications/service.js";

export class ExtraHoursError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 403 | 404 | 409 | 500 = 400,
  ) {
    super(message);
    this.name = "ExtraHoursError";
  }
}

function mapRequestView(request: {
  _id: Types.ObjectId | string;
  studentUserId: string;
  studentId: string;
  academicTermId: string;
  requestingAdvisorId?: string | null;
  requestedHours: number;
  courses: Array<{
    courseCode: string;
    courseName?: string;
    creditHours: number;
    courseType: "repeated" | "new";
    pricePerHour: number;
    subtotal: number;
  }>;
  totalCost: number;
  coordinatorDecision: "pending" | "approved" | "rejected";
  coordinatorNote?: string;
  status:
    | "Pending Approval"
    | "Awaiting Payment Choice"
    | "Deferred to Next Installment"
    | "Paid"
    | "Failed"
    | "Cancelled"
    | "Refunded";
  settlementOption: "none" | "deferred-installment" | "wallet" | "gateway";
  settlementStatus: "unsettled" | "deferred" | "paid" | "cancelled" | "refunded";
  deferredChargeId?: Types.ObjectId | string | null;
  activatedAt?: Date | null;
  confirmedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): ExtraHoursRequestView {
  return {
    id: request._id.toString(),
    studentUserId: request.studentUserId,
    studentId: request.studentId,
    academicTermId: request.academicTermId,
    requestingAdvisorId: request.requestingAdvisorId ?? null,
    requestedHours: request.requestedHours,
    courses: request.courses.map((c) => ({
      courseCode: c.courseCode,
      courseName: c.courseName || undefined,
      creditHours: c.creditHours,
      courseType: c.courseType,
      pricePerHour: c.pricePerHour,
      subtotal: c.subtotal,
    })),
    totalCost: request.totalCost,
    coordinatorDecision: request.coordinatorDecision,
    coordinatorNote: request.coordinatorNote ?? "",
    status: request.status,
    settlementOption: request.settlementOption,
    settlementStatus: request.settlementStatus,
    deferredChargeId: request.deferredChargeId ? request.deferredChargeId.toString() : null,
    activatedAt: request.activatedAt ? request.activatedAt.toISOString() : null,
    confirmedAt: request.confirmedAt ? request.confirmedAt.toISOString() : null,
    createdAt: request.createdAt
      ? new Date(request.createdAt).toISOString()
      : new Date().toISOString(),
    updatedAt: request.updatedAt
      ? new Date(request.updatedAt).toISOString()
      : new Date().toISOString(),
  };
}

function mapDeferredChargeView(charge: {
  _id: Types.ObjectId | string;
  studentUserId: string;
  studentId: string;
  extraHoursRequestId: Types.ObjectId | string;
  reference: string;
  academicTermId: string;
  installmentName: string;
  amount: number;
  status: "outstanding" | "paid" | "cancelled";
  confirmedAt: Date;
  createdAt: Date;
}): DeferredChargeView {
  return {
    id: charge._id.toString(),
    studentUserId: charge.studentUserId,
    studentId: charge.studentId,
    extraHoursRequestId: charge.extraHoursRequestId.toString(),
    reference: charge.reference,
    academicTermId: charge.academicTermId,
    installmentName: charge.installmentName,
    amount: charge.amount,
    currency: "EGP",
    status: charge.status,
    confirmedAt: charge.confirmedAt.toISOString(),
    createdAt: charge.createdAt.toISOString(),
  };
}

export async function getOwnWallet(userId: string): Promise<WalletSummary> {
  const transactions = await WalletTransaction.find({ userId })
    .sort({ occurredAt: -1, _id: -1 })
    .lean();

  return {
    balance: transactions[0]?.resultingBalance ?? 0,
    currency: "EGP",
    transactions: transactions.map((transaction) => ({
      id: transaction._id.toString(),
      type: transaction.type,
      amount: transaction.amount,
      occurredAt: transaction.occurredAt.toISOString(),
      related: transaction.related,
      resultingBalance: transaction.resultingBalance,
    })),
  };
}

export async function getOwnExtraHoursRequests(userId: string): Promise<ExtraHoursRequestView[]> {
  const requests = await ExtraHoursRequest.find({ studentUserId: userId })
    .sort({ createdAt: -1 })
    .lean();
  return requests.map(mapRequestView);
}

export async function getExtraHoursRequestById(
  userId: string,
  requestId: string,
): Promise<ExtraHoursRequestView | null> {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new ExtraHoursError("Invalid extra-hours request identifier.", 400);
  }
  const request = await ExtraHoursRequest.findById(requestId).lean();
  if (!request) return null;
  if (request.studentUserId !== userId) {
    throw new ExtraHoursError("You can only view your own extra-hours requests.", 403);
  }
  return mapRequestView(request);
}

export async function getOwnDeferredCharges(userId: string): Promise<DeferredChargeView[]> {
  const charges = await DeferredCharge.find({ studentUserId: userId })
    .sort({ confirmedAt: -1 })
    .lean();
  return charges.map(mapDeferredChargeView);
}

export async function confirmInstallmentDeferral(
  userId: string,
  requestId: string,
  deps = {
    publishNotification: notifications.publish,
  },
): Promise<ConfirmInstallmentResponse> {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new ExtraHoursError("Invalid extra-hours request identifier.", 400);
  }

  const request = await ExtraHoursRequest.findById(requestId);
  if (!request) {
    throw new ExtraHoursError("Extra-hours request not found.", 404);
  }

  if (request.studentUserId !== userId) {
    throw new ExtraHoursError(
      "You can only confirm settlement for your own extra-hours requests.",
      403,
    );
  }

  if (request.status === "Deferred to Next Installment") {
    throw new ExtraHoursError(
      "This extra-hours request has already been deferred to your next installment.",
      409,
    );
  }
  if (request.status === "Paid") {
    throw new ExtraHoursError("This extra-hours request has already been paid.", 409);
  }
  if (request.status === "Cancelled" || request.status === "Refunded") {
    throw new ExtraHoursError("This extra-hours request has been cancelled.", 409);
  }
  if (request.coordinatorDecision !== "approved" && request.status !== "Awaiting Payment Choice") {
    throw new ExtraHoursError(
      "Only approved extra-hours requests awaiting payment choice can be deferred.",
      409,
    );
  }

  const term = Types.ObjectId.isValid(request.academicTermId)
    ? await AcademicTerm.findById(request.academicTermId).lean()
    : null;

  const installmentName = term
    ? `Next University Installment (${term.name})`
    : "Next University Installment";

  const now = new Date();
  const hex = request._id.toString().slice(-4).toUpperCase();
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  const reference = `DEF-${now.getFullYear()}-${hex}-${randomSuffix}`;

  const execute = async (session?: ClientSession): Promise<ConfirmInstallmentResponse> => {
    // 1. Create outstanding DeferredCharge linked to next installment
    const createdCharges = await DeferredCharge.create(
      [
        {
          studentUserId: userId,
          studentId: request.studentId,
          extraHoursRequestId: request._id,
          reference,
          academicTermId: request.academicTermId,
          installmentName,
          amount: request.totalCost,
          currency: "EGP",
          status: "outstanding",
          confirmedAt: now,
        },
      ],
      session ? { session } : {},
    );
    const deferredCharge = createdCharges[0];
    if (!deferredCharge) {
      throw new ExtraHoursError("Could not create deferred charge.", 500);
    }

    // 2. Update ExtraHoursRequest status, settlement option and activated timestamp
    request.status = "Deferred to Next Installment";
    request.settlementOption = "deferred-installment";
    request.settlementStatus = "deferred";
    request.deferredChargeId = deferredCharge._id;
    request.confirmedAt = now;
    request.activatedAt = now;
    await request.save(session ? { session } : undefined);

    // 3. Immediately activate approved hours on student profile
    await StudentProfile.updateOne(
      { userId },
      { $inc: { approvedExtraHours: request.requestedHours } },
      session ? { session } : {},
    );

    // 4. Immediately activate approved courses on student schedule
    const courseCodes = request.courses.map((c) => c.courseCode);
    if (courseCodes.length > 0) {
      await StudentSchedule.updateOne(
        { studentUserId: userId, academicTermId: request.academicTermId },
        { $addToSet: { requiredCourseCodes: { $each: courseCodes } } },
        session ? { session } : {},
      );
    }

    // 5. Append deferred-to-next-installment action in ScheduleWorkflow
    await ScheduleWorkflow.findOneAndUpdate(
      { studentUserId: userId, academicTermId: request.academicTermId },
      {
        $push: {
          actions: {
            action: "deferred-to-next-installment",
            occurredAt: now,
            actorUserId: userId,
            sourceId: request._id.toString(),
            revision: null,
            actorRole: null,
          },
        },
      },
      session ? { session, upsert: true } : { upsert: true },
    );

    // 6. Mandatory rule: The amount must NOT also be charged to the wallet or gateway.
    // (No WalletTransaction created, wallet balance unmodified, no gateway call).

    // 7. Publish in-app notification to student
    try {
      await deps.publishNotification(
        {
          eventId: `evt-def-charge-${deferredCharge._id.toString()}`,
          recipientUserId: userId,
          type: "finance.extra-hours-deferred",
          title: "Extra-hours amount deferred to next installment",
          body: `Your extra-hours charge of ${request.totalCost} EGP (${request.requestedHours} hrs) has been added to your next installment (${installmentName}). Your approved hours and courses have been activated.`,
          occurredAt: now.toISOString(),
          actionUrl: "/wallet",
          source: { area: "finance", entityId: deferredCharge._id.toString() },
        },
        session ? { session } : {},
      );
    } catch {
      // Non-fatal notification error
    }

    return {
      message:
        "Approved extra-hours amount confirmed and added to your next university installment.",
      request: mapRequestView(request),
      deferredCharge: mapDeferredChargeView(deferredCharge),
    };
  };

  let session: ClientSession | undefined;
  if (mongoose.connection.readyState === 1) {
    try {
      session = await mongoose.startSession();
    } catch {
      session = undefined;
    }
  }

  if (session) {
    try {
      let result!: ConfirmInstallmentResponse;
      await session.withTransaction(async () => {
        result = await execute(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  } else {
    return await execute();
  }
}
