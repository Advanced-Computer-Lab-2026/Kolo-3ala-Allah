import type { ClientSession } from "mongoose";
import { AcademicTerm } from "./model.js";

/** Public term lookup for date-specific teaching occupancy, including overlapping terms. */
export async function findTeachingTermsForWindow(
  startsAt: Date,
  endsAt: Date,
  session: ClientSession | null = null,
) {
  const terms = await AcademicTerm.find({
    teachingStartsAt: { $lt: endsAt },
    teachingEndsAt: { $gte: startsAt },
  })
    .select("_id teachingStartsAt teachingEndsAt")
    .session(session)
    .lean();
  return terms.map((term) => ({
    id: term._id.toString(),
    teachingStartsAt: term.teachingStartsAt,
    teachingEndsAt: term.teachingEndsAt,
  }));
}
