import mongoose, { type ClientSession, type InferSchemaType } from "mongoose";
import type { z } from "zod";
import { claimActiveAdvisor, getAcademicAdvisorIdentity } from "../accounts/identity-service.js";
import { canAuthenticate } from "../accounts/policy.js";
import { clubService } from "../clubs/service.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { getEventBookings, rebookEventHall } from "../rooms/hall-request-service.js";
import {
  MAX_EVENT_ATTENDEES,
  attendeeParamsSchema,
  createEventSchema,
  eventIdSchema,
  importAttendeesSchema,
  scheduleEventSchema,
  updateAttendeeSchema,
  updateEventSchema,
  type advisorEventSchema,
  type eventDetailSchema,
} from "./contract.js";
import { Event } from "./model.js";

type Actor = {
  id: string;
  email: string;
  role: string;
  active: boolean;
  name?: string;
};
type Stored = InferSchemaType<typeof Event.schema> & {
  _id: mongoose.Types.ObjectId;
};
type AdvisorEvent = z.infer<typeof advisorEventSchema>;
type EventDetail = z.infer<typeof eventDetailSchema>;

export class EventError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

const STUDENT_ROLES = ["normal-student", "advising-student"];

/** Events belong to active advisors and to students assigned as a club head. */
async function requireOrganizer(actor: Actor, session?: ClientSession) {
  if (canAuthenticate(actor)) {
    if (actor.role === "advisor") {
      const identity = session
        ? await claimActiveAdvisor(actor.id, session)
        : await getAcademicAdvisorIdentity(actor.id);
      if (identity) return;
    } else if (STUDENT_ROLES.includes(actor.role)) {
      const club = session
        ? await clubService.claimHead(actor.id, session)
        : await clubService.myClub(actor.id);
      if (club) return;
    }
  }
  throw new EventError(403, "Active advisor or club head access required.");
}

function summary(event: Stored, booking?: AdvisorEvent["booking"]): AdvisorEvent {
  const attendees = event.attendees ?? [];
  return {
    id: event._id.toString(),
    title: event.title,
    description: event.description,
    ownerUserId: event.ownerUserId,
    startsAt: event.startsAt?.toISOString() ?? null,
    endsAt: event.endsAt?.toISOString() ?? null,
    attendeeCount: attendees.length,
    presentCount: attendees.filter((attendee) => attendee.present).length,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
    booking: booking ?? {
      status: "not-requested",
      request: null,
      reservation: null,
      actions: { canRequestHall: true, canWithdrawRequest: false, canCancelReservation: false },
      timezone: "Africa/Cairo",
    },
  };
}

function detail(event: Stored, booking?: AdvisorEvent["booking"]): EventDetail {
  return {
    ...summary(event, booking),
    attendees: (event.attendees ?? []).map((attendee) => ({
      id: attendee._id.toString(),
      name: attendee.name,
      email: attendee.email ?? null,
      studentId: attendee.studentId ?? null,
      present: attendee.present ?? false,
    })),
  };
}

function attendeeKeys(attendee: {
  name: string;
  email?: string | null;
  studentId?: string | null;
}) {
  const keys: string[] = [];
  if (attendee.email) keys.push(`email:${attendee.email.toLowerCase()}`);
  if (attendee.studentId) keys.push(`id:${attendee.studentId.toLowerCase()}`);
  if (keys.length === 0) keys.push(`name:${attendee.name.trim().toLowerCase()}`);
  return keys;
}

export function createEventService(now = () => new Date()) {
  async function load(actor: Actor, eventId: string, session?: ClientSession) {
    const event = await Event.findOne({ _id: eventId, ownerUserId: actor.id })
      .session(session ?? null)
      .lean();
    if (!event) throw new EventError(404, "Event not found.");
    return event as Stored;
  }
  async function withBooking(event: Stored, session?: ClientSession) {
    const key = event._id.toString();
    const bookings = await getEventBookings([key], now(), session);
    return detail(event, bookings.get(key));
  }
  return {
    async create(actor: Actor, input: z.input<typeof createEventSchema>) {
      const fields = createEventSchema.parse(input);
      return mongoose.connection.transaction(async (session) => {
        await requireOrganizer(actor, session);
        const [event] = await Event.create(
          [
            {
              title: fields.title,
              description: fields.description,
              ownerUserId: actor.id,
              startsAt: fields.startsAt ? new Date(fields.startsAt) : null,
              endsAt: fields.endsAt ? new Date(fields.endsAt) : null,
            },
          ],
          { session },
        );
        return detail(event!.toObject() as Stored);
      });
    },
    async list(actor: Actor) {
      await requireOrganizer(actor);
      const events = await Event.find({ ownerUserId: actor.id })
        .sort({ startsAt: -1, createdAt: -1, _id: -1 })
        .lean();
      const bookings = await getEventBookings(
        events.map((event) => event._id.toString()),
        now(),
      );
      return {
        items: events.map((event) => summary(event as Stored, bookings.get(event._id.toString()))),
      };
    },
    async get(actor: Actor, id: string) {
      await requireOrganizer(actor);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      return withBooking(await load(actor, eventId));
    },
    async update(actor: Actor, id: string, input: z.input<typeof updateEventSchema>) {
      const fields = updateEventSchema.parse(input);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      return mongoose.connection.transaction(async (session) => {
        await requireOrganizer(actor, session);
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id },
          { $set: fields },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!event) throw new EventError(404, "Event not found.");
        return withBooking(event as Stored, session);
      });
    },
    /**
     * Assigns, moves or clears the event's time. An active hall request or
     * reservation never keeps the old time: it is re-requested at the new time
     * for staff approval, or released, in the same transaction.
     */
    async schedule(actor: Actor, id: string, input: z.input<typeof scheduleEventSchema>) {
      const fields = scheduleEventSchema.parse(input);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      const window =
        fields.startsAt && fields.endsAt
          ? {
              startsAt: new Date(fields.startsAt),
              endsAt: new Date(fields.endsAt),
            }
          : null;
      return withCourseCatalogueMutation(async (session) => {
        await requireOrganizer(actor, session);
        const current = await load(actor, eventId, session);
        const unchanged =
          (current.startsAt?.getTime() ?? null) === (window?.startsAt.getTime() ?? null) &&
          (current.endsAt?.getTime() ?? null) === (window?.endsAt.getTime() ?? null);
        if (!unchanged || fields.hall === "release")
          await rebookEventHall(
            actor,
            eventId,
            window,
            window ? fields.hall : "release",
            session,
            now(),
          );
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id },
          {
            $set: {
              startsAt: window?.startsAt ?? null,
              endsAt: window?.endsAt ?? null,
            },
          },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!event) throw new EventError(404, "Event not found.");
        return withBooking(event as Stored, session);
      });
    },
    async importAttendees(actor: Actor, id: string, input: z.input<typeof importAttendeesSchema>) {
      const fields = importAttendeesSchema.parse(input);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      return mongoose.connection.transaction(async (session) => {
        await requireOrganizer(actor, session);
        const current = await load(actor, eventId, session);
        const kept = fields.mode === "replace" ? [] : (current.attendees ?? []);
        const seen = new Set(kept.flatMap(attendeeKeys));
        const additions = [];
        let skipped = 0;
        for (const attendee of fields.attendees) {
          const keys = attendeeKeys(attendee);
          if (keys.some((key) => seen.has(key))) {
            skipped += 1;
            continue;
          }
          keys.forEach((key) => seen.add(key));
          additions.push({ ...attendee, present: attendee.present ?? false });
        }
        if (kept.length + additions.length > MAX_EVENT_ATTENDEES)
          throw new EventError(409, `An event can list at most ${MAX_EVENT_ATTENDEES} attendees.`);
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id, updatedAt: current.updatedAt },
          fields.mode === "replace"
            ? { $set: { attendees: additions } }
            : { $push: { attendees: { $each: additions } } },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!event) throw new EventError(409, "The attendance list changed. Reload and retry.");
        return {
          event: await withBooking(event as Stored, session),
          added: additions.length,
          skipped,
        };
      });
    },
    async updateAttendee(
      actor: Actor,
      params: { eventId: string; attendeeId: string },
      input: z.input<typeof updateAttendeeSchema>,
    ) {
      const { eventId, attendeeId } = attendeeParamsSchema.parse(params);
      const fields = updateAttendeeSchema.parse(input);
      return mongoose.connection.transaction(async (session) => {
        await requireOrganizer(actor, session);
        const current = await load(actor, eventId, session);
        const target = current.attendees?.find((item) => item._id.toString() === attendeeId);
        if (!target) throw new EventError(404, "Attendee not found.");
        const merged = {
          name: fields.name ?? target.name,
          email: fields.email !== undefined ? fields.email : (target.email ?? null),
          studentId: fields.studentId !== undefined ? fields.studentId : (target.studentId ?? null),
        };
        const others = new Set(
          (current.attendees ?? [])
            .filter((item) => item._id.toString() !== attendeeId)
            .flatMap(attendeeKeys),
        );
        if (attendeeKeys(merged).some((key) => others.has(key)))
          throw new EventError(409, "Another attendee already has this email or student ID.");
        const set = Object.fromEntries(
          Object.entries({
            ...merged,
            present: fields.present ?? target.present,
          }).map(([key, value]) => [`attendees.$.${key}`, value]),
        );
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id, "attendees._id": attendeeId },
          { $set: set },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!event) throw new EventError(404, "Attendee not found.");
        return withBooking(event as Stored, session);
      });
    },
    async removeAttendee(actor: Actor, params: { eventId: string; attendeeId: string }) {
      const { eventId, attendeeId } = attendeeParamsSchema.parse(params);
      return mongoose.connection.transaction(async (session) => {
        await requireOrganizer(actor, session);
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id },
          { $pull: { attendees: { _id: attendeeId } } },
          { session, returnDocument: "after" },
        ).lean();
        if (!event) throw new EventError(404, "Event not found.");
        return withBooking(event as Stored, session);
      });
    },
  };
}

export const eventService = createEventService();
