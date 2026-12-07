import type { ClientSession } from "mongoose";
import { cairoDay, type TimeRange } from "../../infrastructure/cairo-time.js";
import { findTeachingTermsForWindow } from "../terms/room-occupancy.js";
import { CourseOffering } from "./model.js";

export type TeachingRoomOccupancy = TimeRange & { roomLabel: string };
/** Public occupancy service; callers never read offering/term models or student schedules. */
export async function getPublishedRoomOccupancy(
  date: string,
  roomLabels: readonly string[],
  session: ClientSession | null = null,
): Promise<TeachingRoomOccupancy[]> {
  if (roomLabels.length === 0) return [];
  const day = cairoDay(date);
  const terms = await findTeachingTermsForWindow(day.startsAt, day.endsAt, session);
  if (terms.length === 0) return [];
  const normalize = (label: string) => label.trim().toLowerCase();
  const labels = new Set(roomLabels.map(normalize));
  const byId = new Map(terms.map((term) => [term.id, term]));
  const offerings = await CourseOffering.find({
    published: true,
    academicTermId: { $in: terms.map((term) => term.id) },
    "slots.day": day.day,
  })
    .select("academicTermId slots.room slots.day slots.startTime slots.endTime")
    .session(session)
    .lean();
  return offerings.flatMap((offering) => {
    const term = byId.get(offering.academicTermId)!;
    return offering.slots.flatMap((slot) => {
      if (slot.day !== day.day || !labels.has(normalize(slot.room))) return [];
      // Match calendar recurrence semantics: session starts must lie in the teaching period.
      return day
        .wallRanges(slot.startTime, slot.endTime)
        .filter(
          (range) =>
            range.startsAt >= term.teachingStartsAt && range.startsAt <= term.teachingEndsAt,
        )
        .map((range) => ({ roomLabel: slot.room, ...range }));
    });
  });
}
