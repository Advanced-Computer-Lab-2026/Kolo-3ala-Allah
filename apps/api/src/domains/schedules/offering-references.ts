import type { ClientSession } from "mongoose";
import { StudentSchedule, StandardScheduleTemplate } from "./model.js";
import type { Assignment } from "./validation.js";

export type OfferingScheduleReference = {
  requiredCourseCodes?: readonly string[];
  assignments: readonly Assignment[];
};

export async function findOfferingScheduleReferences(
  academicTermId: string,
  courseCode: string,
  session: ClientSession,
): Promise<{
  studentSchedules: OfferingScheduleReference[];
  standardTemplates: OfferingScheduleReference[];
}> {
  const filter = {
    academicTermId,
    assignments: { $elemMatch: { courseCode } },
  };
  const [studentSchedules, standardTemplates] = await Promise.all([
    StudentSchedule.find(filter).session(session).lean(),
    StandardScheduleTemplate.find(filter).session(session).lean(),
  ]);
  return { studentSchedules, standardTemplates };
}

export async function findStudentScheduleReferencesForOffering(
  academicTermId: string,
  courseCode: string,
  session: ClientSession | null = null,
): Promise<OfferingScheduleReference[]> {
  const query = StudentSchedule.find({
    academicTermId,
    assignments: { $elemMatch: { courseCode } },
  });
  return (await (session ? query.session(session) : query).lean()) as OfferingScheduleReference[];
}
