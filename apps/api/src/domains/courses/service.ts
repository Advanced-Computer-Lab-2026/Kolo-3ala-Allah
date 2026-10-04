import { Course } from "./model.js";
import type { CourseView, CreateCourseInput } from "./contract.js";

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

export function createCourseService(repository: typeof Course = Course) {
  return {
    async createCourse(input: CreateCourseInput): Promise<CourseView> {
      const code = input.code.trim();
      const existing = await repository
        .findOne({ code: { $regex: new RegExp(`^${escapeRegex(code)}$`, "i") } })
        .lean();
      if (existing) {
        throw new DuplicateCourseError(code);
      }

      const rawPrereqs = (input.prerequisites ?? []).map((p) => p.trim());
      const uniquePrereqs = Array.from(new Set(rawPrereqs.filter(Boolean)));

      for (const prereq of uniquePrereqs) {
        if (prereq.toLowerCase() === code.toLowerCase()) {
          throw new InvalidCourseError("A course cannot have itself as a prerequisite.");
        }
      }

      if (uniquePrereqs.length > 0) {
        const found = await repository
          .find({ code: { $in: uniquePrereqs } })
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

      try {
        const created = await repository.create({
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
        });
        return toView(created);
      } catch (error: unknown) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
        ) {
          throw new DuplicateCourseError(code);
        }
        throw error;
      }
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
      const course = (await repository.findById(courseId).lean()) as StoredCourse | null;
      if (!course) throw new CourseNotFoundError();

      if (course.prerequisites.length === 0) {
        const dependent = await repository.findOne({ prerequisites: course.code }).lean();
        if (dependent) {
          throw new CourseInUseError(course.code, dependent.code);
        }
      }

      const result = await repository.deleteOne({ _id: courseId });
      if (result.deletedCount !== 1) throw new CourseNotFoundError();
      return toView(course);
    },

    async getCoursesByCodes(codes: readonly string[]) {
      return repository.find({ code: { $in: codes } }).lean();
    },
  };
}

export const courseService = createCourseService();

export async function getCoursesByCodes(codes: readonly string[]) {
  return courseService.getCoursesByCodes(codes);
}
