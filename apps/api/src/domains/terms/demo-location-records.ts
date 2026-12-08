import type { ClientSession } from "mongoose";
import { AcademicTerm } from "./model.js";
/** Read-only migration projection; teaching recurrence uses the existing Cairo semantics. */
export async function readDemoLocationTerms(session: ClientSession | null = null) {
  return AcademicTerm.find({})
    .select("teachingStartsAt teachingEndsAt")
    .sort({ _id: 1 })
    .session(session)
    .lean();
}
