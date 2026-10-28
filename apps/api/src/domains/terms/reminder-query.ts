import type { ClientSession } from "mongoose";
import { AcademicTerm } from "./model.js";

export async function findTermsNearAdvisingDeadline(now: Date, session?: ClientSession) {
  return AcademicTerm.find({
    advisingDeadline: { $gt: now, $lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
  })
    .session(session ?? null)
    .lean();
}
