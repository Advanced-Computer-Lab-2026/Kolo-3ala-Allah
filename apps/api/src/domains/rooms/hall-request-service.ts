import { createHash } from "node:crypto";
import type { ClientSession, InferSchemaType } from "mongoose";
import { z } from "zod";
import {
  getAccountIdentity,
  claimHallAdvisor,
  claimHallApprover,
  getHallApprovalStaffIds,
} from "../accounts/identity-service.js";
import { canAuthenticate } from "../accounts/policy.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { notifications } from "../notifications/service.js";
import { clubService } from "../clubs/service.js";
import { RoomReservation } from "./occupancy-model.js";
import { HallRequest } from "./hall-request-model.js";
import {
  RoomBookingError,
  validateRoomBooking,
  reservationView,
  type ReservationActor,
} from "./reservation-service.js";
import { notifyRoomReservation } from "./reservation-notifications.js";
import {
  createHallRequestSchema,
  hallDecisionSchema,
  hallRequestQuerySchema,
  withdrawHallRequestSchema,
  type hallRequestViewSchema,
} from "./hall-request-contract.js";

type Stored = InferSchemaType<typeof HallRequest.schema> & { _id: { toString(): string } };
function view(record: Stored, now: Date): z.infer<typeof hallRequestViewSchema> {
  return {
    id: record._id.toString(),
    organizerId: record.organizerId,
    organizerName: record.organizerName ?? null,
    organizerEmail: record.organizerEmail ?? null,
    roomId: record.roomId,
    roomCode: record.roomCode,
    startsAt: record.startsAt.toISOString(),
    endsAt: record.endsAt.toISOString(),
    purpose: record.purpose,
    attendance: record.attendance,
    status: record.status === "pending" && record.startsAt <= now ? "expired" : record.status,
    revision: record.revision,
    createdAt: record.createdAt.toISOString(),
    decidedAt: record.decidedAt?.toISOString() ?? null,
    decidedBy: record.decidedBy ?? null,
    reason: record.reason ?? null,
    reservationId: record.reservationId ?? null,
    timezone: "Africa/Cairo",
  };
}
function assertActor(actor: ReservationActor, staff = false) {
  if (
    !actor.id ||
    !canAuthenticate(actor) ||
    !(
      staff ? ["coordinator", "administrator"] : ["advisor", "normal-student", "advising-student"]
    ).includes(actor.role)
  )
    throw new RoomBookingError(
      403,
      staff
        ? "Active administrator or coordinator access required."
        : "Active advisor access required.",
    );
}
async function notice(
  record: Stored,
  event: string,
  now: Date,
  session: ClientSession,
  recipients = [record.organizerId],
) {
  for (const recipientUserId of recipients)
    await notifications.publish(
      {
        eventId: `rooms:hall:${record._id}:${event}`,
        recipientUserId,
        type: `rooms.hall-request-${event}`,
        title: `Hall request ${event}`,
        body: `${record.roomCode}: ${new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }).format(record.startsAt)} (Cairo).${record.reason ? ` Reason: ${record.reason}` : ""}`,
        occurredAt: now.toISOString(),
        actionUrl: `${event === "submitted" ? "/room-management/hall-requests" : "/rooms/hall-requests"}?request=${record._id}`,
        source: { area: "rooms", entityId: record._id.toString() },
      },
      { session },
    );
}
export function createHallRequestService(runtime: { now?: () => Date } = {}) {
  const clock = () => runtime.now?.() ?? new Date();
  return {
    async isClubHead(userId: string) {
      return Boolean(await clubService.myClub(userId));
    },
    async submit(actor: ReservationActor, input: z.infer<typeof createHallRequestSchema>) {
      assertActor(actor);
      const parsed = createHallRequestSchema.parse(input);
      const canonical = {
        roomId: parsed.roomId.toLowerCase(),
        startsAt: new Date(parsed.startsAt).toISOString(),
        endsAt: new Date(parsed.endsAt).toISOString(),
        purpose: parsed.purpose,
        attendance: parsed.attendance,
      };
      const requestKey = parsed.requestKey.toLowerCase();
      const requestHash = createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
      await HallRequest.init();
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const organizer =
          actor.role === "advisor"
            ? await claimHallAdvisor(actor.id, session)
            : await clubService.claimHead(actor.id, session);
        if (!organizer)
          throw new RoomBookingError(403, "An active advisor or assigned club head is required.");
        const existing = await HallRequest.findOne({ organizerId: actor.id, requestKey })
          .session(session)
          .lean();
        if (existing) {
          if (existing.requestHash !== requestHash)
            throw new RoomBookingError(409, "Request key was used for a different hall request.");
          return { request: view(existing, now), created: false };
        }
        const room = await validateRoomBooking(organizer, parsed, session, now, true);
        const [created] = await HallRequest.create(
          [
            {
              ...canonical,
              startsAt: new Date(canonical.startsAt),
              endsAt: new Date(canonical.endsAt),
              organizerId: actor.id,
              roomCode: room.code,
              organizerName: organizer.name,
              organizerEmail: organizer.email,
              requestKey,
              requestHash,
            },
          ],
          { session },
        );
        await notice(
          created!.toObject(),
          "submitted",
          now,
          session,
          await getHallApprovalStaffIds(session),
        );
        return { request: view(created!.toObject(), now), created: true };
      });
    },
    async list(actor: ReservationActor, input: z.infer<typeof hallRequestQuerySchema>) {
      const staff = ["administrator", "coordinator"].includes(actor.role);
      assertActor(actor, staff);
      if (!staff && actor.role !== "advisor" && !(await clubService.myClub(actor.id)))
        throw new RoomBookingError(403, "An active club head assignment is required.");
      const query = hallRequestQuerySchema.parse(input),
        now = clock();
      const filter = {
        ...(query.requestId ? { _id: query.requestId } : {}),
        ...(staff ? {} : { organizerId: actor.id }),
        ...(query.status === "all"
          ? {}
          : query.status === "expired"
            ? { status: "pending" as const, startsAt: { $lte: now } }
            : query.status === "pending"
              ? { status: "pending" as const, startsAt: { $gt: now } }
              : { status: query.status }),
      };
      const [records, total] = await Promise.all([
        HallRequest.find(filter)
          .sort({ startsAt: 1, _id: 1 })
          .skip(query.offset)
          .limit(query.limit)
          .lean(),
        HallRequest.countDocuments(filter),
      ]);
      return {
        items: await Promise.all(
          records.map(async (record) => {
            const identity =
              !record.organizerName || !record.organizerEmail
                ? await getAccountIdentity(record.organizerId)
                : null;
            return {
              ...view(record, now),
              organizerName: record.organizerName ?? identity?.fullName ?? null,
              organizerEmail: record.organizerEmail ?? identity?.email ?? null,
            };
          }),
        ),
        total,
        limit: query.limit,
        offset: query.offset,
      };
    },
    async decide(actor: ReservationActor, id: string, input: z.infer<typeof hallDecisionSchema>) {
      assertActor(actor, true);
      const parsed = hallDecisionSchema.parse(input);
      await RoomReservation.init();
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        if (!(await claimHallApprover(actor.id, session)))
          throw new RoomBookingError(403, "Active approval staff access required.");
        const record = await HallRequest.findById(id).session(session).lean();
        if (!record) throw new RoomBookingError(404, "Hall request not found.");
        const status = parsed.decision === "approve" ? "approved" : "rejected";
        if (
          record.status === status &&
          record.decidedBy === actor.id &&
          (parsed.decision !== "reject" || record.reason === parsed.reason)
        )
          return view(record, now);
        if (
          record.status !== "pending" ||
          record.revision !== parsed.revision ||
          record.startsAt <= now
        )
          throw new RoomBookingError(409, "Request changed or expired. Reload it before deciding.");
        let reservationId: string | null = null;
        if (parsed.decision === "approve") {
          const identity = await getAccountIdentity(record.organizerId);
          const organizer =
            identity?.role === "advisor"
              ? await claimHallAdvisor(record.organizerId, session)
              : await clubService.claimHead(record.organizerId, session);
          if (!organizer)
            throw new RoomBookingError(
              403,
              "The organizer is no longer an active advisor or club head.",
            );
          const input = {
            roomId: record.roomId,
            startsAt: record.startsAt.toISOString(),
            endsAt: record.endsAt.toISOString(),
            purpose: record.purpose,
            attendance: record.attendance,
            requestKey: record.requestKey,
          };
          const room = await validateRoomBooking(organizer, input, session, now, true, id);
          const [booking] = await RoomReservation.create(
            [
              {
                ...input,
                startsAt: record.startsAt,
                endsAt: record.endsAt,
                organizerId: organizer.id,
                organizerName: organizer.name,
                organizerEmail: organizer.email,
                roomCode: room.code,
                building: room.building,
                requestKey: `hall:${id}`,
                requestHash: record.requestHash,
                status: "confirmed",
              },
            ],
            { session },
          );
          reservationId = booking!._id.toString();
          await notifyRoomReservation(
            "created",
            reservationView(booking!.toObject(), now),
            organizer.id,
            now,
            session,
          );
        }
        const updated = await HallRequest.findOneAndUpdate(
          { _id: id, status: "pending", revision: parsed.revision },
          {
            $set: {
              status,
              decidedAt: now,
              decidedBy: actor.id,
              reason: parsed.decision === "reject" ? parsed.reason : null,
              reservationId,
            },
            $inc: { revision: 1 },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!updated) throw new RoomBookingError(409, "Hall request changed.");
        await notice(updated, status, now, session);
        return view(updated, now);
      });
    },
    async withdraw(
      actor: ReservationActor,
      id: string,
      input: z.infer<typeof withdrawHallRequestSchema>,
    ) {
      assertActor(actor);
      if (actor.role !== "advisor" && !(await clubService.myClub(actor.id)))
        throw new RoomBookingError(403, "An active club head assignment is required.");
      const parsed = withdrawHallRequestSchema.parse(input);
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const record = await HallRequest.findOne({ _id: id, organizerId: actor.id })
          .session(session)
          .lean();
        if (!record) throw new RoomBookingError(404, "Hall request not found.");
        if (record.status === "withdrawn") return view(record, now);
        if (
          record.status !== "pending" ||
          record.revision !== parsed.revision ||
          record.startsAt <= now
        )
          throw new RoomBookingError(
            409,
            "Only a current future pending request can be withdrawn.",
          );
        const updated = await HallRequest.findOneAndUpdate(
          { _id: id, status: "pending", revision: parsed.revision },
          {
            $set: { status: "withdrawn", decidedAt: now, decidedBy: actor.id },
            $inc: { revision: 1 },
          },
          { session, returnDocument: "after" },
        ).lean();
        if (!updated) throw new RoomBookingError(409, "Hall request changed.");
        await notice(updated, "withdrawn", now, session);
        return view(updated, now);
      });
    },
  };
}
export const hallRequestService = createHallRequestService();
