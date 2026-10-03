import { Types } from "mongoose";
import { AcademicTerm } from "./model.js";
import type { AcademicTermView, CreateTermInput } from "./contract.js";

export async function getAcademicTerm(id: string) {
  return Types.ObjectId.isValid(id) ? AcademicTerm.findById(id).lean() : null;
}

export class DuplicateTermError extends Error {
  constructor() {
    super("A term already exists for this academic year and season.");
  }
}

export function createTermService(model: Pick<typeof AcademicTerm, "create"> = AcademicTerm) {
  return {
    async createTerm(input: CreateTermInput): Promise<AcademicTermView> {
      try {
        const term = await model.create({
          name: input.name,
          academicYear: input.academicYear,
          season: input.season,
          startsAt: new Date(input.startsAt),
          endsAt: new Date(input.endsAt),
          teachingStartsAt: new Date(input.teachingStartsAt),
          teachingEndsAt: new Date(input.teachingEndsAt),
          advisingDeadline: new Date(input.advisingDeadline),
          swapDeadline: new Date(input.swapDeadline),
        });
        return {
          id: term.id,
          name: term.name,
          academicYear: term.academicYear,
          season: term.season,
          timezone: "Africa/Cairo",
          startsAt: term.startsAt.toISOString(),
          endsAt: term.endsAt.toISOString(),
          teachingStartsAt: term.teachingStartsAt.toISOString(),
          teachingEndsAt: term.teachingEndsAt.toISOString(),
          advisingDeadline: term.advisingDeadline.toISOString(),
          swapDeadline: term.swapDeadline.toISOString(),
        };
      } catch (error) {
        if ((error as { code?: unknown }).code === 11000) throw new DuplicateTermError();
        throw error;
      }
    },
  };
}
export const termService = createTermService();

export const termDeadlineFields = {
  advising: "advisingDeadline",
  "normal-student-schedule-swap": "swapDeadline",
} as const;
export type TermDeadlineAction = keyof typeof termDeadlineFields;
type TermDeadlines = { advisingDeadline: Date; swapDeadline: Date };

export class TermDeadlinePassedError extends Error {
  readonly status = 403;
  constructor(readonly action: TermDeadlineAction) {
    super(
      action === "advising"
        ? "The advising deadline for this term has passed."
        : "The whole-schedule swap deadline for this term has passed.",
    );
  }
}

// Deadlines are inclusive: an action at the exact deadline instant is still allowed.
export function isBeforeTermDeadline(
  term: TermDeadlines,
  action: TermDeadlineAction,
  now: Date = new Date(),
) {
  return now.getTime() <= term[termDeadlineFields[action]].getTime();
}

export function assertBeforeTermDeadline(
  term: TermDeadlines,
  action: TermDeadlineAction,
  now: Date = new Date(),
) {
  if (!isBeforeTermDeadline(term, action, now)) throw new TermDeadlinePassedError(action);
}
