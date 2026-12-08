import type { ClientSession } from "mongoose";
import { StudentSchedule, StandardScheduleTemplate } from "./model.js";

/** Location-only correction: retain schedule revisions, slot IDs and validation evidence. */
export async function advanceLocationOfferingReferences(
  academicTermId: string,
  courseCode: string,
  previousRevision: number,
  session: ClientSession,
) {
  const filter = {
    academicTermId,
    assignments: { $elemMatch: { courseCode, offeringRevision: previousRevision } },
  };
  const update = { $set: { "assignments.$[assignment].offeringRevision": previousRevision + 1 } };
  const options = {
    session,
    arrayFilters: [
      { "assignment.courseCode": courseCode, "assignment.offeringRevision": previousRevision },
    ],
  };
  const students = await StudentSchedule.updateMany(filter, update, options);
  const templates = await StandardScheduleTemplate.updateMany(filter, update, options);
  return students.modifiedCount + templates.modifiedCount;
}
