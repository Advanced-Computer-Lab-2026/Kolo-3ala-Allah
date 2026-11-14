import { Course } from "./model.js";
import type { ClientSession } from "mongoose";
import { withCourseCatalogueMutation } from "./mutation.js";
import { isCourseCodeOffered } from "../offerings/service.js";
import { hasCompletedCourseReference } from "../accounts/service.js";
import { isCourseCodeRecorded } from "../transcripts/references.js";
import {
  findScheduleCourseCodeReference,
  type ScheduleCourseCodeReference,
} from "../schedules/service.js";
import {
  createCourseSchema,
  type CourseView,
  type CreateCourseInput,
  type UpdateCourseInput,
} from "./contract.js";

export class DuplicateCourseError extends Error {
  constructor(code: string) {
    super(`A course with code "${code}" already exists in the course catalogue.`);
  }
}

export class InvalidCourseError extends Error {}

export class CourseNotFoundError extends Error {
  constructor() {
    super("Course not found in the course catalogue.");
  }
}

export class CourseInUseError extends Error {
  constructor(courseCode: string, dependentCourseCode: string) {
    super(
      `Course "${courseCode}" cannot be deleted because it is a prerequisite for "${dependentCourseCode}".`,
    );
  }
}

export class CourseReferencedError extends Error {
  constructor(courseCode: string, reference: string) {
    super(`Course "${courseCode}" cannot be deleted because it is referenced by ${reference}.`);
  }
}

export class CourseCodeInUseError extends Error {
  constructor(courseCode: string, dependentCourseCode: string) {
    super(
      `Course code "${courseCode}" cannot be changed because it is a prerequisite for "${dependentCourseCode}".`,
    );
  }
}

export class CourseCodeReferencedError extends Error {
  constructor(courseCode: string, referencedBy: string) {
    super(
      `Course code "${courseCode}" cannot be changed because it is already referenced by ${referencedBy}.`,
    );
  }
}

const scheduleReferenceLabels: Record<ScheduleCourseCodeReference, string> = {
  "standard-schedule-template": "an existing standard schedule template",
  "student-schedule-required-courses": "an existing student schedule's required courses",
  "student-schedule-assignments": "an existing student schedule's assignments",
};

// Offerings and schedules store course references by code, so a used code must stay stable.
// The offerings domain imports this module, so its functions are only called lazily.
export function createCourseCodeReferenceLookup(
  queries: {
    isCourseCodeOffered: (code: string, session?: ClientSession | null) => Promise<boolean>;
    findScheduleCourseCodeReference: (
      code: string,
      session?: ClientSession | null,
    ) => Promise<ScheduleCourseCodeReference | null>;
    hasCompletedCourseReference?: (
      code: string,
      session?: ClientSession | null,
    ) => Promise<boolean>;
    isCourseCodeRecorded?: (code: string, session?: ClientSession | null) => Promise<boolean>;
  } = {
    isCourseCodeOffered: (code, session) => isCourseCodeOffered(code, session),
    findScheduleCourseCodeReference: (code, session) =>
      findScheduleCourseCodeReference(code, session ?? undefined),
    hasCompletedCourseReference: (code, session) =>
      hasCompletedCourseReference(code, session ?? undefined),
    isCourseCodeRecorded: (code, session) => isCourseCodeRecorded(code, session ?? undefined),
  },
) {
  return async (code: string, session?: ClientSession | null): Promise<string | null> => {
    const isOffered = session
      ? await queries.isCourseCodeOffered(code, session)
      : await queries.isCourseCodeOffered(code);
    if (isOffered) return "an existing course offering";
    const scheduleReference = await queries.findScheduleCourseCodeReference(code, session);
    if (scheduleReference) return scheduleReferenceLabels[scheduleReference];
    const completedCourseExists = session
      ? await queries.hasCompletedCourseReference?.(code, session)
      : await queries.hasCompletedCourseReference?.(code);
    if (completedCourseExists) return "a student's completed course history";
    return (await queries.isCourseCodeRecorded?.(code, session))
      ? "an existing transcript course attempt"
      : null;
  };
}

export class CourseChangedError extends Error {
  constructor() {
    super("This course was changed by someone else. Reload it and try again.");
  }
}

type StoredCourse = {
  _id: { toString(): string };
  code: string;
  name: string;
  creditHours?: number | null;
  courseType: "core" | "elective" | "huma";
  faculty: string;
  majors: string[];
  recommendedSemesters: number[];
  offeringSeasons: ("winter" | "spring" | "summer")[];
  prerequisites: string[];
  requiredSessions?: { lecture: number; tutorial: number; lab: number } | null;
  createdAt?: Date;
  updatedAt?: Date;
};

function toView(doc: StoredCourse): CourseView {
  return {
    id: doc._id.toString(),
    code: doc.code,
    name: doc.name,
    creditHours: doc.creditHours ?? null,
    courseType: doc.courseType,
    faculty: doc.faculty,
    majors: doc.majors,
    recommendedSemesters: doc.recommendedSemesters,
    offeringSeasons: doc.offeringSeasons,
    prerequisites: doc.prerequisites,
    requiredSessions: doc.requiredSessions
      ? {
          lecture: doc.requiredSessions.lecture,
          tutorial: doc.requiredSessions.tutorial,
          lab: doc.requiredSessions.lab,
        }
      : null,
    createdAt: doc.createdAt?.toISOString(),
    updatedAt: doc.updatedAt?.toISOString(),
  };
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDuplicateKey(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export function createCourseService(
  repository: typeof Course = Course,
  findCourseCodeReference: (
    code: string,
    session?: ClientSession | null,
  ) => Promise<string | null> = repository === Course
    ? createCourseCodeReferenceLookup()
    : async () => null,
  mutate: <T>(
    callback: (session: ClientSession | null) => Promise<T>,
  ) => Promise<T> = repository === Course
    ? withCourseCatalogueMutation
    : (callback) => callback(null),
) {
  async function validatePrerequisites(
    code: string,
    prerequisites: readonly string[],
    session: ClientSession | null,
  ) {
    const rawPrereqs = prerequisites.map((p) => p.trim());
    const uniquePrereqs = Array.from(new Set(rawPrereqs.filter(Boolean)));

    for (const prereq of uniquePrereqs) {
      if (prereq.toLowerCase() === code.toLowerCase()) {
        throw new InvalidCourseError("A course cannot have itself as a prerequisite.");
      }
    }

    if (uniquePrereqs.length > 0) {
      const found = await (
        session
          ? repository.find({ code: { $in: uniquePrereqs } }, null, { session })
          : repository.find({ code: { $in: uniquePrereqs } })
      )
        .select("code")
        .lean();
      const foundCodes = new Set(found.map((c) => c.code));
      const missing = uniquePrereqs.filter((c) => !foundCodes.has(c));
      if (missing.length > 0) {
        throw new InvalidCourseError(
          `Prerequisite course "${missing[0]}" does not exist in the course catalogue.`,
        );
      }
    }
    return uniquePrereqs;
  }

  async function validateNoPrerequisiteCycle(
    courseId: string,
    code: string,
    prerequisites: readonly string[],
    session: ClientSession | null,
  ) {
    const query = repository.find({ _id: { $ne: courseId } });
    const courses = await (session ? query.session(session) : query)
      .select("code prerequisites")
      .lean();
    const graph = new Map<string, string[]>(
      courses.map((course: { code: string; prerequisites?: string[] }) => [
        course.code.toLocaleLowerCase(),
        (course.prerequisites ?? []).map((prerequisite: string) =>
          prerequisite.toLocaleLowerCase(),
        ),
      ]),
    );
    graph.set(
      code.toLocaleLowerCase(),
      prerequisites.map((value) => value.toLocaleLowerCase()),
    );
    const reachesCourse = (current: string, visited: Set<string>): boolean => {
      if (current === code.toLocaleLowerCase()) return true;
      if (visited.has(current)) return false;
      visited.add(current);
      return (graph.get(current) ?? []).some((prerequisite) =>
        reachesCourse(prerequisite, visited),
      );
    };
    if (
      prerequisites.some((prerequisite) =>
        reachesCourse(prerequisite.toLocaleLowerCase(), new Set()),
      )
    )
      throw new InvalidCourseError("Prerequisite relationships cannot contain a cycle.");
  }

  return {
    async createCourse(input: CreateCourseInput): Promise<CourseView> {
      return mutate(async (session) => {
        const code = input.code.trim();
        const duplicateFilter = { code: { $regex: new RegExp(`^${escapeRegex(code)}$`, "i") } };
        const existing = await (
          session
            ? repository.findOne(duplicateFilter, null, { session })
            : repository.findOne(duplicateFilter)
        ).lean();
        if (existing) {
          throw new DuplicateCourseError(code);
        }

        const uniquePrereqs = await validatePrerequisites(code, input.prerequisites ?? [], session);

        try {
          const document = {
            code,
            name: input.name.trim(),
            creditHours: input.creditHours,
            courseType: input.courseType,
            faculty: input.faculty.trim(),
            majors: input.majors.map((m) => m.trim()),
            recommendedSemesters: input.recommendedSemesters,
            offeringSeasons: input.offeringSeasons,
            prerequisites: uniquePrereqs,
            requiredSessions: input.requiredSessions ?? null,
          };
          const created = session
            ? (await repository.create([document], { session }))[0]!
            : await repository.create(document);
          return toView(created);
        } catch (error: unknown) {
          if (isDuplicateKey(error)) {
            throw new DuplicateCourseError(code);
          }
          throw error;
        }
      });
    },

    async updateCourse(courseId: string, changes: UpdateCourseInput): Promise<CourseView> {
      return mutate(async (session) => {
        const current = (await (
          session ? repository.findById(courseId, null, { session }) : repository.findById(courseId)
        ).lean()) as StoredCourse | null;
        if (!current) throw new CourseNotFoundError();

        const {
          id: _id,
          createdAt: _createdAt,
          updatedAt: _updatedAt,
          ...stored
        } = toView(current);
        const merged = createCourseSchema.safeParse({ ...stored, ...changes });
        if (!merged.success) {
          throw new InvalidCourseError(merged.error.issues[0]?.message ?? "Invalid course data.");
        }
        const next = merged.data;
        const code = next.code;

        if (code !== current.code) {
          const duplicateFilter = {
            _id: { $ne: courseId },
            code: { $regex: new RegExp(`^${escapeRegex(code)}$`, "i") },
          };
          const duplicate = await (
            session
              ? repository.findOne(duplicateFilter, null, { session })
              : repository.findOne(duplicateFilter)
          ).lean();
          if (duplicate) throw new DuplicateCourseError(code);

          // Other catalogue courses reference prerequisites by code.
          const dependentFilter = { _id: { $ne: courseId }, prerequisites: current.code };
          const dependent = await (
            session
              ? repository.findOne(dependentFilter, null, { session })
              : repository.findOne(dependentFilter)
          ).lean();
          if (dependent) throw new CourseCodeInUseError(current.code, dependent.code);

          const reference = await findCourseCodeReference(current.code, session);
          if (reference) throw new CourseCodeReferencedError(current.code, reference);
        }

        const uniquePrereqs = await validatePrerequisites(code, next.prerequisites, session);
        if (changes.prerequisites !== undefined)
          await validateNoPrerequisiteCycle(courseId, code, uniquePrereqs, session);

        try {
          const updated = (await repository
            .findOneAndUpdate(
              { _id: courseId, updatedAt: current.updatedAt ?? null },
              {
                $set: {
                  code,
                  name: next.name,
                  creditHours: next.creditHours,
                  courseType: next.courseType,
                  faculty: next.faculty,
                  majors: next.majors,
                  recommendedSemesters: next.recommendedSemesters,
                  offeringSeasons: next.offeringSeasons,
                  prerequisites: uniquePrereqs,
                  requiredSessions: next.requiredSessions ?? null,
                },
              },
              { returnDocument: "after", runValidators: true, ...(session ? { session } : {}) },
            )
            .lean()) as StoredCourse | null;
          if (!updated) throw new CourseChangedError();
          return toView(updated);
        } catch (error: unknown) {
          if (isDuplicateKey(error)) throw new DuplicateCourseError(code);
          throw error;
        }
      });
    },

    async listCourses(filter?: {
      courseType?: string | undefined;
      offeringSeason?: string | undefined;
      search?: string | undefined;
    }): Promise<CourseView[]> {
      const query: Record<string, unknown> = {};
      if (filter?.courseType) {
        query.courseType = filter.courseType;
      }
      if (filter?.offeringSeason) {
        query.offeringSeasons = filter.offeringSeason;
      }
      if (filter?.search) {
        const escaped = escapeRegex(filter.search.trim());
        query.$or = [
          { code: { $regex: new RegExp(escaped, "i") } },
          { name: { $regex: new RegExp(escaped, "i") } },
        ];
      }

      const courses = await repository.find(query).sort({ code: 1 }).lean();
      return (courses as unknown as StoredCourse[]).map(toView);
    },

    async deleteCourse(courseId: string): Promise<CourseView> {
      return mutate(async (session) => {
        const course = (await (
          session ? repository.findById(courseId, null, { session }) : repository.findById(courseId)
        ).lean()) as StoredCourse | null;
        if (!course) throw new CourseNotFoundError();

        const dependent = await (
          session
            ? repository.findOne({ prerequisites: course.code }, null, { session })
            : repository.findOne({ prerequisites: course.code })
        ).lean();
        if (dependent) {
          throw new CourseInUseError(course.code, dependent.code);
        }

        const reference = session
          ? await findCourseCodeReference(course.code, session)
          : await findCourseCodeReference(course.code);
        if (reference) throw new CourseReferencedError(course.code, reference);

        const result = session
          ? await repository.deleteOne({ _id: courseId } as never, { session })
          : await repository.deleteOne({ _id: courseId } as never);
        if (result.deletedCount !== 1) throw new CourseNotFoundError();
        return toView(course);
      });
    },

    async getCoursesByCodes(codes: readonly string[], session: ClientSession | null = null) {
      const query = repository.find({ code: { $in: codes } });
      return (session ? query.session(session) : query).lean();
    },
  };
}

export const courseService = createCourseService();

export async function getCoursesByCodes(
  codes: readonly string[],
  session: ClientSession | null = null,
) {
  return courseService.getCoursesByCodes(codes, session);
}

export async function getCourseCodeById(courseId: string): Promise<string | null> {
  if (!/^[a-f\d]{24}$/i.test(courseId)) return null;
  const course = await Course.findById(courseId).select("code").lean();
  return course?.code ?? null;
}
