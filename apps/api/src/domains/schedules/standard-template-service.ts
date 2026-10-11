import type { z } from "zod";
import { StandardScheduleTemplate } from "./model.js";
import { StudentSchedule } from "./model.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings, withOfferingMutation } from "../offerings/service.js";
import { inspectAssignments } from "./validation.js";
import type {
  standardScheduleTemplateSchema,
  updateStandardScheduleTemplateSchema,
} from "./contract.js";

export type StandardScheduleTemplateView = z.infer<typeof standardScheduleTemplateSchema>;
export type StandardScheduleTemplateUpdate = z.infer<typeof updateStandardScheduleTemplateSchema>;

export class StandardTemplateUpdateError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404 | 409,
  ) {
    super(message);
    this.name = "StandardTemplateUpdateError";
  }
}

export function templateView(template: {
  _id: { toString(): string };
  academicTermId: string;
  major: string;
  semester: number;
  groupNumber: string;
  published: boolean;
  assignments: StandardScheduleTemplateView["assignments"];
}): StandardScheduleTemplateView {
  return {
    id: template._id.toString(),
    academicTermId: template.academicTermId,
    major: template.major,
    semester: template.semester,
    groupNumber: template.groupNumber,
    published: template.published,
    assignments: template.assignments,
  };
}

export async function listStandardScheduleTemplates(): Promise<StandardScheduleTemplateView[]> {
  const templates = await StandardScheduleTemplate.find()
    .sort({ academicTermId: 1, major: 1, semester: 1, groupNumber: 1 })
    .lean();
  return templates.map(templateView);
}

export async function updateStandardScheduleTemplate(
  update: StandardScheduleTemplateUpdate,
): Promise<StandardScheduleTemplateView | null> {
  return withOfferingMutation(update.academicTermId, async (session) => {
    const key = {
      academicTermId: update.academicTermId,
      major: update.major,
      semester: update.semester,
      groupNumber: update.groupNumber,
    };
    const current = await StandardScheduleTemplate.findOne(key).session(session).lean();
    if (!current) return null;
    const referenced = await StudentSchedule.exists({
      academicTermId: update.academicTermId,
      kind: "standard",
      standardTemplateId: current._id.toString(),
    }).session(session);
    if (referenced)
      throw new StandardTemplateUpdateError(
        "This template is assigned to students. Reassign those students before editing it.",
        409,
      );

    const codes = update.assignments.map((assignment) => assignment.courseCode);
    const [courses, offerings] = await Promise.all([
      getCoursesByCodes(codes, session),
      getTermOfferings(update.academicTermId, codes, session),
    ]);
    const issues = inspectAssignments(
      update.academicTermId,
      [],
      update.assignments,
      courses,
      offerings,
    ).issues;
    for (const offering of offerings) {
      if (
        !offering.eligibleGroups.some(
          (group) => group.major === update.major && group.semester === update.semester,
        )
      )
        issues.push(
          `${offering.courseCode}: offering is not eligible for this major and semester.`,
        );
    }
    if (issues.length) throw new StandardTemplateUpdateError(issues.join(" "), 400);

    const updated = await StandardScheduleTemplate.findOneAndUpdate(
      key,
      { $set: { assignments: update.assignments } },
      { returnDocument: "after", runValidators: true, session },
    ).lean();
    return updated ? templateView(updated) : null;
  });
}
