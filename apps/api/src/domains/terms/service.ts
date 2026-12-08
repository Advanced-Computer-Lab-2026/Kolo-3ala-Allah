import { Types, type ClientSession } from "mongoose";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { assertRoomReservationsFitTeaching } from "../rooms/timetable-protection.js";
import { AcademicTerm } from "./model.js";
import {
  createTermSchema,
  type AcademicTermView,
  type CreateTermInput,
  type UpdateTermInput,
} from "./contract.js";

export async function getAcademicTerm(id: string, session: ClientSession | null = null) {
  if (!Types.ObjectId.isValid(id)) return null;
  const query = AcademicTerm.findById(id);
  return (session ? query.session(session) : query).lean();
}

export async function findAcademicTermByYearAndSeason(
  academicYear: string,
  season: AcademicTermView["season"],
  session: ClientSession | null = null,
) {
  const query = AcademicTerm.findOne({ academicYear, season });
  return (session ? query.session(session) : query).lean();
}

/**
 * Term order follows each term's stored `startsAt` instant, the same field used to sort term lists.
 * A source is previous only when it is a different term and that instant is strictly earlier.
 */
export function academicTermPrecedes(
  source: { _id: { toString(): string }; startsAt: Date },
  target: { _id: { toString(): string }; startsAt: Date },
) {
  return (
    source._id.toString() !== target._id.toString() &&
    source.startsAt.getTime() < target.startsAt.getTime()
  );
}

export class DuplicateTermError extends Error {
  constructor() {
    super("A term already exists for this academic year and season.");
  }
}
export class InvalidTermError extends Error {}
export class TermChangedError extends Error {
  constructor() {
    super("This term was changed by someone else. Reload it and try again.");
  }
}

type StoredTerm = {
  _id: { toString(): string };
  name: string;
  academicYear: string;
  season: AcademicTermView["season"];
  startsAt: Date;
  endsAt: Date;
  teachingStartsAt: Date;
  teachingEndsAt: Date;
  advisingDeadline: Date;
  swapDeadline: Date;
};
function toView(term: StoredTerm): AcademicTermView {
  return {
    id: term._id.toString(),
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
}
function toRecord(input: CreateTermInput) {
  return {
    name: input.name,
    academicYear: input.academicYear,
    season: input.season,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    teachingStartsAt: new Date(input.teachingStartsAt),
    teachingEndsAt: new Date(input.teachingEndsAt),
    advisingDeadline: new Date(input.advisingDeadline),
    swapDeadline: new Date(input.swapDeadline),
  };
}
function isDuplicateKey(error: unknown) {
  return (error as { code?: unknown }).code === 11000;
}

export function createTermService(
  model: Pick<
    typeof AcademicTerm,
    "create" | "find" | "findById" | "findOneAndUpdate"
  > = AcademicTerm,
) {
  return {
    async createTerm(input: CreateTermInput): Promise<AcademicTermView> {
      try {
        return toView(await model.create(toRecord(input)));
      } catch (error) {
        if (isDuplicateKey(error)) throw new DuplicateTermError();
        throw error;
      }
    },
    async listTerms(): Promise<AcademicTermView[]> {
      const terms = await model.find().sort({ startsAt: -1, _id: -1 }).lean();
      return terms.map(toView);
    },
    async updateTerm(id: string, changes: UpdateTermInput): Promise<AcademicTermView | null> {
      if (!Types.ObjectId.isValid(id)) return null;
      const update = async (session: ClientSession | null): Promise<AcademicTermView | null> => {
        const query = model.findById(id);
        const current = await (session ? query.session(session) : query).lean();
        if (!current) return null;
        const { id: _id, timezone: _timezone, ...stored } = toView(current);
        const merged = createTermSchema.safeParse({ ...stored, ...changes });
        if (!merged.success)
          throw new InvalidTermError(merged.error.issues[0]?.message ?? "Invalid term data.");
        try {
          const updated = await model
            .findOneAndUpdate(
              { _id: id, updatedAt: current.updatedAt },
              { $set: toRecord(merged.data) },
              { returnDocument: "after", runValidators: true, ...(session ? { session } : {}) },
            )
            .lean();
          if (!updated) throw new TermChangedError();
          if (session) await assertRoomReservationsFitTeaching(session);
          return toView(updated);
        } catch (error) {
          if (isDuplicateKey(error)) throw new DuplicateTermError();
          throw error;
        }
      };
      // Real persistence uses the shared transaction; injected model adapters retain
      // their existing optimistic-write contract and own their persistence behavior.
      return model === AcademicTerm ? withCourseCatalogueMutation(update) : update(null);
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

export { findTermsNearAdvisingDeadline } from "./reminder-query.js";
