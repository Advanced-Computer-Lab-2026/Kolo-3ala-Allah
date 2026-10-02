import { CourseOffering } from "./model.js";

export async function getTermOfferings(academicTermId: string, codes: readonly string[]) {
  return CourseOffering.find({ academicTermId, courseCode: { $in: codes } }).lean();
}
