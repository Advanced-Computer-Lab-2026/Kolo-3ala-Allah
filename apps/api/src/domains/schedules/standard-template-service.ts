import type { z } from "zod";
import { StandardScheduleTemplate } from "./model.js";
import type {
  standardScheduleTemplateSchema,
  updateStandardScheduleTemplateSchema,
} from "./contract.js";

export type StandardScheduleTemplateView = z.infer<typeof standardScheduleTemplateSchema>;
export type StandardScheduleTemplateUpdate = z.infer<typeof updateStandardScheduleTemplateSchema>;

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
  const template = await StandardScheduleTemplate.findOneAndUpdate(
    {
      academicTermId: update.academicTermId,
      major: update.major,
      semester: update.semester,
      groupNumber: update.groupNumber,
    },
    { $set: { assignments: update.assignments } },
    { new: true, runValidators: true },
  ).lean();

  return template ? templateView(template) : null;
}
