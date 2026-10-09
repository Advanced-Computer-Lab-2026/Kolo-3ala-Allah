import type { z } from "zod";
import type { ClientSession } from "mongoose";
import { getCoursesByCodes } from "../courses/service.js";
import { getTermOfferings, withOfferingMutation } from "../offerings/service.js";
import { StandardScheduleTemplate } from "./model.js";
import { inspectAssignments, type CalendarCourse, type CalendarOffering } from "./validation.js";
import type {
  standardScheduleTemplateSchema,
  updateStandardScheduleTemplateSchema,
} from "./contract.js";

export type StandardScheduleTemplateView = z.infer<typeof standardScheduleTemplateSchema>;
export type StandardScheduleTemplateUpdate = z.infer<typeof updateStandardScheduleTemplateSchema>;

export class StandardTemplateError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 409,
  ) {
    super(message);
  }
}

type TemplateRecord = {
  _id: { toString(): string };
  academicTermId: string;
  major: string;
  semester: number;
  groupNumber: string;
  published: boolean;
  updatedAt: Date;
  assignments: StandardScheduleTemplateView["assignments"];
};

function templateView(template: TemplateRecord): StandardScheduleTemplateView {
  return {
    id: template._id.toString(),
    academicTermId: template.academicTermId,
    major: template.major,
    semester: template.semester,
    groupNumber: template.groupNumber,
    published: template.published,
    updatedAt: template.updatedAt.toISOString(),
    assignments: template.assignments,
  };
}

export async function listStandardScheduleTemplates(): Promise<StandardScheduleTemplateView[]> {
  const templates = await StandardScheduleTemplate.find()
    .sort({ academicTermId: 1, major: 1, semester: 1, groupNumber: 1 })
    .lean();
  return templates.map(templateView);
}

type TemplateKey = Pick<
  StandardScheduleTemplateUpdate,
  "academicTermId" | "major" | "semester" | "groupNumber"
>;
type Dependencies = {
  transaction: (
    academicTermId: string,
    mutate: (session: ClientSession) => Promise<StandardScheduleTemplateView | null>,
  ) => Promise<StandardScheduleTemplateView | null>;
  find: (key: TemplateKey, session: ClientSession) => Promise<TemplateRecord | null>;
  save: (
    key: TemplateKey,
    update: StandardScheduleTemplateUpdate,
    session: ClientSession,
  ) => Promise<TemplateRecord | null>;
  courses: (codes: string[], session: ClientSession) => Promise<CalendarCourse[]>;
  offerings: (
    termId: string,
    codes: string[],
    session: ClientSession,
  ) => Promise<
    (CalendarOffering & { eligibleGroups: { major?: string | null; semester?: number | null }[] })[]
  >;
};

export function createStandardTemplateUpdater(
  deps: Dependencies = {
    transaction: withOfferingMutation,
    find: async (key, session) => StandardScheduleTemplate.findOne(key).session(session).lean(),
    save: async (key, update, session) =>
      StandardScheduleTemplate.findOneAndUpdate(
        { ...key, updatedAt: new Date(update.expectedUpdatedAt) },
        {
          $set: {
            assignments: update.assignments,
            updatedAt: new Date(Math.max(Date.now(), Date.parse(update.expectedUpdatedAt) + 1)),
          },
        },
        { returnDocument: "after", runValidators: true, session, timestamps: false },
      ).lean(),
    courses: getCoursesByCodes,
    offerings: getTermOfferings,
  },
) {
  return async (
    update: StandardScheduleTemplateUpdate,
  ): Promise<StandardScheduleTemplateView | null> => {
    const key = {
      academicTermId: update.academicTermId,
      major: update.major,
      semester: update.semester,
      groupNumber: update.groupNumber,
    };
    // Use the same term lock as offering edits/publication so validation and saving
    // cannot race an offering change. Existing student schedules are separate snapshots.
    return deps.transaction(key.academicTermId, async (session) => {
      const current = await deps.find(key, session);
      if (!current) return null;
      if (current.updatedAt.getTime() !== Date.parse(update.expectedUpdatedAt))
        throw new StandardTemplateError(
          "This template was changed by someone else. Reload it and try again.",
          409,
        );
      const codes = update.assignments.map((assignment) => assignment.courseCode);
      const courses = await deps.courses(codes, session);
      const offerings = await deps.offerings(key.academicTermId, codes, session);
      const issues = inspectAssignments(
        key.academicTermId,
        [],
        update.assignments,
        courses,
        offerings,
      ).issues;
      for (const offering of offerings) {
        if (
          !offering.eligibleGroups.some(
            (group) => group.major === key.major && group.semester === key.semester,
          )
        )
          issues.push(
            `${offering.courseCode}: offering is not eligible for this major and semester.`,
          );
      }
      if (issues.length) throw new StandardTemplateError(issues.join(" "), 400);
      const saved = await deps.save(key, update, session);
      if (!saved)
        throw new StandardTemplateError(
          "This template was changed by someone else. Reload it and try again.",
          409,
        );
      return templateView(saved);
    });
  };
}

export const updateStandardScheduleTemplate = createStandardTemplateUpdater();
