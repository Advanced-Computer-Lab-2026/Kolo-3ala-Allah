import { createHash, randomUUID } from "node:crypto";
import type { ClientSession, InferSchemaType } from "mongoose";
import { z } from "zod";
import {
  getAccountIdentity,
  claimActiveAdvisor,
  claimHallApprover,
  getHallApprovalStaffIds,
} from "../accounts/identity-service.js";
import { canAuthenticate } from "../accounts/policy.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { notifications } from "../notifications/service.js";
import { clubService } from "../clubs/service.js";
import { getEventTitles, ownsEvent, setEventWindow } from "../events/booking-context.js";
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
  type eventBookingSchema,
  type hallRequestViewSchema,
} from "./hall-request-contract.js";

type Stored = InferSchemaType<typeof HallRequest.schema> & { _id: { toString(): string } };
function view(record: Stored, now: Date): z.infer<typeof hallRequestViewSchema> {
  return {
    id: record._id.toString(),
    organizerId: record.organizerId,
    organizerName: record.organizerName ?? null,
    organizerEmail: record.organizerEmail ?? null,
    ...(record.eventId ? { eventId: record.eventId } : {}),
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

type EventBooking = z.infer<typeof eventBookingSchema>;

export async function getEventBookings(eventIds: string[], now: Date, session?: ClientSession) {
  const bookings = new Map<string, EventBooking>();
  if (eventIds.length === 0) return bookings;
  const requests = await HallRequest.find({ eventId: { $in: eventIds } })
    .sort({ createdAt: -1, _id: -1 })
    .session(session ?? null)
    .lean();
  const reservationIds = requests.flatMap((request) =>
    request.status === "approved" && request.reservationId ? [request.reservationId] : [],
  );
  const reservations = reservationIds.length
    ? await RoomReservation.find({ _id: { $in: reservationIds } })
        .session(session ?? null)
        .lean()
    : [];
  const reservationsById = new Map(reservations.map((record) => [record._id.toString(), record]));
  for (const record of requests) {
    if (!record.eventId) continue;
    const previous = bookings.get(record.eventId);
    if (previous && !previous.actions.canRequestHall) continue;
    const request = view(record, now);
    const linked = reservationsById.get(request.reservationId ?? "");
    const reservation = linked ? reservationView(linked, now) : null;
    const status =
      request.status === "approved" ? (reservation?.status ?? "cancelled") : request.status;
    const active = status === "pending" || status === "confirmed";
    if (previous && !active) continue;
    bookings.set(record.eventId, {
      status,
      request,
      reservation,
      actions: {
        canRequestHall: !active,
        canWithdrawRequest: status === "pending",
        canCancelReservation: status === "confirmed" && Boolean(linked && linked.startsAt > now),
      },
      timezone: request.timezone,
    });
  }
  return bookings;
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
        ...(parsed.eventId ? { eventId: parsed.eventId } : {}),
      };
      const requestKey = parsed.requestKey.toLowerCase();
      const requestHash = createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
      await HallRequest.init();
      return withCourseCatalogueMutation(async (session) => {
        const now = clock();
        const organizer =
          actor.role === "advisor"
            ? await claimActiveAdvisor(actor.id, session)
            : await clubService.claimHead(actor.id, session);
        if (!organizer)
          throw new RoomBookingError(403, "An active advisor or assigned club head is required.");
        if (parsed.eventId && !(await ownsEvent(parsed.eventId, actor.id, session)))
          throw new RoomBookingError(404, "Event not found.");
        const existing = await HallRequest.findOne({ organizerId: actor.id, requestKey })
          .session(session)
          .lean();
        if (existing) {
          if (existing.requestHash !== requestHash)
            throw new RoomBookingError(409, "Request key was used for a different hall request.");
          return { request: view(existing, now), created: false };
        }
        if (parsed.eventId) {
          // The catalogue write precedes these reads and serializes submission with
          // other submissions, staff decisions, reservations and room closures.
          const bookings = await getEventBookings([parsed.eventId], now, session);
          if (bookings.get(parsed.eventId)?.actions.canRequestHall === false)
            throw new RoomBookingError(
              409,
              "This event already has an active hall booking or request.",
            );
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
        if (parsed.eventId)
          await setEventWindow(
            parsed.eventId,
            new Date(canonical.startsAt),
            new Date(canonical.endsAt),
            session,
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
      const eventTitles = await getEventTitles(
        records.flatMap((record) => (record.eventId ? [record.eventId] : [])),
        staff ? undefined : actor.id,
      );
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
              ...(record.eventId ? { eventTitle: eventTitles.get(record.eventId) ?? null } : {}),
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
              ? await claimActiveAdvisor(record.organizerId, session)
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

async function claimOrganizer(actor: ReservationActor, session: ClientSession) {
  return actor.role === "advisor"
    ? claimActiveAdvisor(actor.id, session)
    : clubService.claimHead(actor.id, session);
}

/**
 * Keeps an event's hall booking in step with a new event time. Runs inside the
 * caller's catalogue mutation: the active request is withdrawn or the confirmed
 * reservation cancelled, then (for "re-request") a new pending request for the
 * same hall is submitted at the new time. Any failure rolls the whole move back.
 */
export async function rebookEventHall(
  actor: ReservationActor,
  eventId: string,
  window: { startsAt: Date; endsAt: Date } | null,
  mode: "re-request" | "release",
  session: ClientSession,
  now: Date,
) {
  const booking = (await getEventBookings([eventId], now, session)).get(eventId);
  if (!booking || (booking.status !== "pending" && booking.status !== "confirmed")) return null;
  const request = booking.request!;
  const record = await HallRequest.findById(request.id).session(session).lean();
  if (!record) return null;
  if (booking.status === "pending") {
    const withdrawn = await HallRequest.findOneAndUpdate(
      { _id: record._id, status: "pending", revision: record.revision },
      {
        $set: { status: "withdrawn", decidedAt: now, decidedBy: actor.id },
        $inc: { revision: 1 },
      },
      { session, returnDocument: "after" },
    ).lean();
    if (!withdrawn) throw new RoomBookingError(409, "The hall request changed. Reload and retry.");
    await notice(withdrawn, "withdrawn", now, session);
  } else {
    const reservation = booking.reservation!;
    if (!booking.actions.canCancelReservation)
      throw new RoomBookingError(
        409,
        "The hall reservation has already started, so the event can no longer be moved.",
      );
    const cancelled = await RoomReservation.findOneAndUpdate(
      { _id: reservation.id, status: "confirmed", startsAt: { $gt: now } },
      {
        $set: {
          status: "cancelled",
          cancelledAt: now,
          cancelledBy: actor.id,
          cancelledByName: actor.name?.trim() || null,
          cancelledByEmail: actor.email,
          cancelledByRole: actor.role,
          cancellationReason:
            mode === "re-request" ? "Event moved to a new time." : "Released by the organizer.",
        },
      },
      { session, returnDocument: "after", runValidators: true },
    ).lean();
    if (!cancelled) throw new RoomBookingError(409, "The reservation changed. Reload and retry.");
    await notifyRoomReservation(
      "cancelled",
      reservationView(cancelled, now),
      cancelled.organizerId,
      now,
      session,
    );
  }
  if (mode === "release" || !window) return null;
  const organizer = await claimOrganizer(actor, session);
  if (!organizer)
    throw new RoomBookingError(403, "An active advisor or assigned club head is required.");
  const canonical = {
    roomId: record.roomId,
    startsAt: window.startsAt.toISOString(),
    endsAt: window.endsAt.toISOString(),
    purpose: record.purpose,
    attendance: record.attendance,
    eventId,
  };
  const requestKey = randomUUID();
  const room = await validateRoomBooking(
    organizer,
    { ...canonical, requestKey },
    session,
    now,
    true,
  );
  const [created] = await HallRequest.create(
    [
      {
        ...canonical,
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        organizerId: actor.id,
        roomCode: room.code,
        organizerName: organizer.name,
        organizerEmail: organizer.email,
        requestKey,
        requestHash: createHash("sha256").update(JSON.stringify(canonical)).digest("hex"),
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
  return view(created!.toObject(), now);
}
