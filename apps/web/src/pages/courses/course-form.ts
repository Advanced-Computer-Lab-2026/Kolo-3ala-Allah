import type { paths } from "../../shared/api/schema";

export type CreateCourseBody = NonNullable<
  paths["/api/courses"]["post"]["requestBody"]
>["content"]["application/json"];

export type CourseCatalogueEntry =
  paths["/api/courses"]["get"]["responses"][200]["content"]["application/json"][number];

export type CourseTypeOption = CreateCourseBody["courseType"];
export type OfferingSeasonOption = CreateCourseBody["offeringSeasons"][number];

export interface CourseFormValues {
  code: string;
  name: string;
  creditHours: string;
  courseType: CourseTypeOption;
  faculty: string;
  majors: string[];
  recommendedSemesters: number[];
  offeringSeasons: OfferingSeasonOption[];
  prerequisites: string[];
  lectureSessions: string;
  tutorialSessions: string;
  labSessions: string;
}

export const availableCourseTypes: readonly CourseTypeOption[] = ["core", "elective", "huma"];
export const availableSeasons: readonly OfferingSeasonOption[] = ["winter", "spring", "summer"];
export const availableSemesters = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const standardMajors = ["CS", "DMET"] as const;

export const emptyCourseForm: CourseFormValues = {
  code: "",
  name: "",
  creditHours: "4",
  courseType: "core",
  faculty: "MET",
  majors: ["CS", "DMET"],
  recommendedSemesters: [1],
  offeringSeasons: ["winter"],
  prerequisites: [],
  lectureSessions: "1",
  tutorialSessions: "1",
  labSessions: "0",
};

export function canCreateCourses(role: string | undefined): boolean {
  return role === "administrator";
}

export function toCreateCourseBody(
  values: CourseFormValues,
): { body: CreateCourseBody } | { error: string } {
  const code = values.code.trim();
  if (!code) {
    return { error: "Course code is required." };
  }
  const name = values.name.trim();
  if (!name) {
    return { error: "Course name is required." };
  }
  const creditHoursNum = Number(values.creditHours);
  if (isNaN(creditHoursNum) || creditHoursNum < 0) {
    return { error: "Credit hours must be a non-negative number." };
  }
  if (!availableCourseTypes.includes(values.courseType)) {
    return { error: "Invalid course type." };
  }
  const faculty = values.faculty.trim();
  if (!faculty) {
    return { error: "Faculty is required." };
  }
  const majors = values.majors.map((m) => m.trim()).filter(Boolean);
  if (majors.length === 0) {
    return { error: "Select at least one major." };
  }
  if (values.recommendedSemesters.length === 0) {
    return { error: "Select at least one recommended semester." };
  }
  for (const sem of values.recommendedSemesters) {
    if (!Number.isInteger(sem) || sem < 1 || sem > 10) {
      return { error: "Recommended semesters must be between 1 and 10." };
    }
  }
  if (values.offeringSeasons.length === 0) {
    return { error: "Select at least one offering season." };
  }

  const lecture = Number(values.lectureSessions);
  const tutorial = Number(values.tutorialSessions);
  const lab = Number(values.labSessions);

  if (isNaN(lecture) || lecture < 0 || isNaN(tutorial) || tutorial < 0 || isNaN(lab) || lab < 0) {
    return { error: "Weekly session counts must be non-negative integers." };
  }

  const uniquePrereqs = Array.from(
    new Set(values.prerequisites.map((p) => p.trim()).filter(Boolean)),
  );

  return {
    body: {
      code,
      name,
      creditHours: creditHoursNum,
      courseType: values.courseType,
      faculty,
      majors,
      recommendedSemesters: values.recommendedSemesters,
      offeringSeasons: values.offeringSeasons,
      prerequisites: uniquePrereqs,
      requiredSessions: {
        lecture,
        tutorial,
        lab,
      },
    },
  };
}

export function createCourseErrorMessage(status: number, message?: string): string {
  if (status === 403) return "Only administrators can create courses in the course catalogue.";
  if (status === 409)
    return message || "A course with this code already exists in the course catalogue.";
  if (status === 400 && message) return message;
  return "Could not create course in the catalogue. Please verify the information and try again.";
}
