import { describe, expect, it, vi } from "vitest";
import { Course } from "./model.js";
import {
  CourseInUseError,
  CourseNotFoundError,
  createCourseService,
  DuplicateCourseError,
  InvalidCourseError,
} from "./service.js";
import type { CreateCourseInput } from "./contract.js";

const validCoreCourse: CreateCourseInput = {
  code: "CSEN 102",
  name: "Introduction to Computer Science",
  creditHours: 6,
  courseType: "core",
  faculty: "MET",
  majors: ["CS", "DMET"],
  recommendedSemesters: [1],
  offeringSeasons: ["winter"],
  prerequisites: [],
  requiredSessions: {
    lecture: 1,
    tutorial: 1,
    lab: 1,
  },
};

const validElectiveCourse: CreateCourseInput = {
  code: "CSEN 901",
  name: "Advanced Artificial Intelligence",
  creditHours: 4,
  courseType: "elective",
  faculty: "MET",
  majors: ["CS"],
  recommendedSemesters: [9, 10],
  offeringSeasons: ["winter", "spring"],
  prerequisites: ["CSEN 102"],
  requiredSessions: {
    lecture: 1,
    tutorial: 1,
    lab: 0,
  },
};

describe("createCourse", () => {
  it("persists a course catalogue entry with all required and optional fields", async () => {
    const create = vi.fn(async (doc: object) => {
      const course = new Course(doc);
      await expect(course.validate()).resolves.toBeUndefined();
      return course;
    });
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });

    const service = createCourseService({ create, findOne } as never);
    const result = await service.createCourse(validCoreCourse);

    expect(create).toHaveBeenCalledTimes(1);
    expect(result.code).toBe("CSEN 102");
    expect(result.name).toBe("Introduction to Computer Science");
    expect(result.creditHours).toBe(6);
    expect(result.courseType).toBe("core");
    expect(result.faculty).toBe("MET");
    expect(result.majors).toEqual(["CS", "DMET"]);
    expect(result.recommendedSemesters).toEqual([1]);
    expect(result.offeringSeasons).toEqual(["winter"]);
    expect(result.prerequisites).toEqual([]);
    expect(result.requiredSessions).toEqual({ lecture: 1, tutorial: 1, lab: 1 });
    expect(result.id).toMatch(/^[a-f\d]{24}$/);
  });

  it("manages electives through the same catalogue with multiple semesters and seasons", async () => {
    const create = vi.fn(async (doc: object) => new Course(doc));
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const find = vi.fn().mockReturnValue({
      select: () => ({ lean: async () => [{ code: "CSEN 102" }] }),
    });

    const service = createCourseService({ create, findOne, find } as never);
    const result = await service.createCourse(validElectiveCourse);

    expect(result.courseType).toBe("elective");
    expect(result.recommendedSemesters).toEqual([9, 10]);
    expect(result.offeringSeasons).toEqual(["winter", "spring"]);
    expect(result.prerequisites).toEqual(["CSEN 102"]);
  });

  it("rejects duplicate course codes with DuplicateCourseError", async () => {
    const findOne = vi.fn().mockReturnValue({ lean: async () => ({ code: "CSEN 102" }) });
    const service = createCourseService({ findOne } as never);

    await expect(service.createCourse(validCoreCourse)).rejects.toThrow(DuplicateCourseError);
  });

  it("maps duplicate key database error (code 11000) to DuplicateCourseError", async () => {
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const create = vi.fn(async () => {
      throw Object.assign(new Error("E11000 duplicate key"), { code: 11000 });
    });
    const service = createCourseService({ findOne, create } as never);

    await expect(service.createCourse(validCoreCourse)).rejects.toThrow(DuplicateCourseError);
  });

  it("rejects a course if it lists itself as a prerequisite", async () => {
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const service = createCourseService({ findOne } as never);

    const selfPrereqInput: CreateCourseInput = {
      ...validCoreCourse,
      prerequisites: ["CSEN 102"],
    };

    await expect(service.createCourse(selfPrereqInput)).rejects.toThrow(InvalidCourseError);
    await expect(service.createCourse(selfPrereqInput)).rejects.toThrow(
      "A course cannot have itself as a prerequisite.",
    );
  });

  it("rejects prerequisites that do not exist in the course catalogue", async () => {
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const find = vi.fn().mockReturnValue({
      select: () => ({ lean: async () => [] }),
    });
    const service = createCourseService({ findOne, find } as never);

    await expect(service.createCourse(validElectiveCourse)).rejects.toThrow(
      'Prerequisite course "CSEN 102" does not exist in the course catalogue.',
    );
  });

  it("deduplicates prerequisites before saving", async () => {
    let savedPrereqs: string[] = [];
    const create = vi.fn(async (doc: { prerequisites: string[] }) => {
      savedPrereqs = doc.prerequisites;
      return new Course(doc);
    });
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const find = vi.fn().mockReturnValue({
      select: () => ({ lean: async () => [{ code: "CSEN 102" }] }),
    });
    const service = createCourseService({ create, findOne, find } as never);

    await service.createCourse({
      ...validElectiveCourse,
      prerequisites: ["CSEN 102", "CSEN 102"],
    });

    expect(savedPrereqs).toEqual(["CSEN 102"]);
  });
});

describe("listCourses", () => {
  it("returns course views sorted by code", async () => {
    const docs = [new Course(validCoreCourse), new Course(validElectiveCourse)];
    const find = vi.fn().mockReturnValue({
      sort: () => ({
        lean: async () => docs,
      }),
    });
    const service = createCourseService({ find } as never);
    const list = await service.listCourses();

    expect(list).toHaveLength(2);
    expect(list[0]?.code).toBe("CSEN 102");
    expect(list[1]?.code).toBe("CSEN 901");
  });
});

describe("deleteCourse", () => {
  it("deletes an existing course that no other catalogue course requires", async () => {
    const course = new Course(validCoreCourse);
    const findById = vi.fn().mockReturnValue({ lean: async () => course });
    const findOne = vi.fn().mockReturnValue({ lean: async () => null });
    const deleteOne = vi.fn(async () => ({ deletedCount: 1 }));
    const service = createCourseService({ findById, findOne, deleteOne } as never);

    const deleted = await service.deleteCourse(course.id);

    expect(deleted.code).toBe("CSEN 102");
    expect(deleteOne).toHaveBeenCalledWith({ _id: course.id });
  });

  it("rejects deletion when the course does not exist", async () => {
    const findById = vi.fn().mockReturnValue({ lean: async () => null });
    const service = createCourseService({ findById } as never);

    await expect(service.deleteCourse("c31000000000000000000001")).rejects.toThrow(
      CourseNotFoundError,
    );
  });

  it("deletes a course that has prerequisites without checking reverse dependencies", async () => {
    const course = new Course(validElectiveCourse);
    const findById = vi.fn().mockReturnValue({ lean: async () => course });
    const findOne = vi.fn();
    const deleteOne = vi.fn(async () => ({ deletedCount: 1 }));
    const service = createCourseService({ findById, findOne, deleteOne } as never);

    await expect(service.deleteCourse(course.id)).resolves.toMatchObject({ code: "CSEN 901" });
    expect(findOne).not.toHaveBeenCalled();
    expect(deleteOne).toHaveBeenCalledWith({ _id: course.id });
  });

  it("prevents deleting a course that another course requires as a prerequisite", async () => {
    const course = new Course(validCoreCourse);
    const findById = vi.fn().mockReturnValue({ lean: async () => course });
    const findOne = vi.fn().mockReturnValue({ lean: async () => ({ code: "CSEN 901" }) });
    const deleteOne = vi.fn();
    const service = createCourseService({ findById, findOne, deleteOne } as never);

    await expect(service.deleteCourse(course.id)).rejects.toThrow(CourseInUseError);
    expect(deleteOne).not.toHaveBeenCalled();
  });
});
