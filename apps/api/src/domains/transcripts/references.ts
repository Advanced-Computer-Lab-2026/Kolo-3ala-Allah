import { CourseAttemptResult } from "./model.js";
import type { ClientSession } from "mongoose";

/** Public catalogue guard: recorded attempts retain their course-code reference. */
export async function isCourseCodeRecorded(
  code: string,
  session: ClientSession | null = null,
): Promise<boolean> {
  const query = CourseAttemptResult.exists({ courseCode: code });
  return Boolean(await (session ? query.session(session) : query));
}
