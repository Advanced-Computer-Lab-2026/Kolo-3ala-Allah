import { Course } from "./model.js";

export async function getCoursesByCodes(codes: readonly string[]) {
  return Course.find({ code: { $in: codes } }).lean();
}
