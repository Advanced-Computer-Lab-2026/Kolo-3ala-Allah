import type { ClientSession } from "mongoose";
import { Event } from "./model.js";

export async function ownsEvent(eventId: string, ownerUserId: string, session: ClientSession) {
  return Boolean(await Event.exists({ _id: eventId, ownerUserId }).session(session));
}

export async function getEventTitles(eventIds: string[], ownerUserId?: string) {
  if (eventIds.length === 0) return new Map<string, string>();
  const events = await Event.find({
    _id: { $in: eventIds },
    ...(ownerUserId ? { ownerUserId } : {}),
  })
    .select("title")
    .lean();
  return new Map(events.map((event) => [event._id.toString(), event.title]));
}

/** A hall request for an event carries the event's time; keep the two in step. */
export async function setEventWindow(
  eventId: string,
  startsAt: Date,
  endsAt: Date,
  session: ClientSession,
) {
  await Event.updateOne({ _id: eventId }, { $set: { startsAt, endsAt } }, { session });
}
