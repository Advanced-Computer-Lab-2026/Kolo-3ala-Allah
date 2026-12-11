import mongoose, { type ClientSession, type InferSchemaType } from "mongoose";
import type { z } from "zod";
import { claimActiveAdvisor, getAcademicAdvisorIdentity } from "../accounts/identity-service.js";
import { canAuthenticate } from "../accounts/policy.js";
import { getEventBookings } from "../rooms/hall-request-service.js";
import {
  createEventSchema,
  eventIdSchema,
  updateEventSchema,
  type advisorEventSchema,
} from "./contract.js";
import { Event } from "./model.js";

type Actor = { id: string; email: string; role: string; active: boolean };
type Stored = InferSchemaType<typeof Event.schema> & { _id: mongoose.Types.ObjectId };
type AdvisorEvent = z.infer<typeof advisorEventSchema>;

export class EventError extends Error {
  constructor(
    readonly status: 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

async function requireAdvisor(actor: Actor, session?: ClientSession) {
  if (actor.role === "advisor" && canAuthenticate(actor)) {
    const identity = session
      ? await claimActiveAdvisor(actor.id, session)
      : await getAcademicAdvisorIdentity(actor.id);
    if (identity) return;
  }
  throw new EventError(403, "Active advisor access required.");
}

function view(event: Stored, booking?: AdvisorEvent["booking"]): AdvisorEvent {
  return {
    id: event._id.toString(),
    title: event.title,
    description: event.description,
    ownerUserId: event.ownerUserId,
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

export function createEventService(now = () => new Date()) {
  return {
    async create(actor: Actor, input: z.input<typeof createEventSchema>) {
      const fields = createEventSchema.parse(input);
      return mongoose.connection.transaction(async (session) => {
        await requireAdvisor(actor, session);
        const [event] = await Event.create([{ ...fields, ownerUserId: actor.id }], { session });
        return view(event!);
      });
    },
    async list(actor: Actor) {
      await requireAdvisor(actor);
      const events = await Event.find({ ownerUserId: actor.id })
        .sort({ createdAt: -1, _id: -1 })
        .lean();
      const bookings = await getEventBookings(
        events.map((event) => event._id.toString()),
        now(),
      );
      return { items: events.map((event) => view(event, bookings.get(event._id.toString()))) };
    },
    async get(actor: Actor, id: string) {
      await requireAdvisor(actor);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      const event = await Event.findOne({ _id: eventId, ownerUserId: actor.id }).lean();
      if (!event) throw new EventError(404, "Event not found.");
      const key = event._id.toString();
      const bookings = await getEventBookings([key], now());
      return view(event, bookings.get(key));
    },
    async update(actor: Actor, id: string, input: z.input<typeof updateEventSchema>) {
      const fields = updateEventSchema.parse(input);
      const { eventId } = eventIdSchema.parse({ eventId: id });
      return mongoose.connection.transaction(async (session) => {
        await requireAdvisor(actor, session);
        const event = await Event.findOneAndUpdate(
          { _id: eventId, ownerUserId: actor.id },
          { $set: fields },
          { session, returnDocument: "after", runValidators: true },
        ).lean();
        if (!event) throw new EventError(404, "Event not found.");
        const key = event._id.toString();
        const bookings = await getEventBookings([key], now(), session);
        return view(event, bookings.get(key));
      });
    },
  };
}

export const eventService = createEventService();
