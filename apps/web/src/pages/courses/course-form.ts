import type { paths } from "../../shared/api/schema";

export type CreateCourseBody = NonNullable<
  paths["/api/courses"]["post"]["requestBody"]
>["content"]["application/json"];

export type UpdateCourseBody =
  paths["/api/courses/{courseId}"]["patch"]["requestBody"]["content"]["application/json"];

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

export function courseToFormValues(course: CourseCatalogueEntry): CourseFormValues {
  return {
    code: course.code,
    name: course.name,
    creditHours: course.creditHours === null ? "" : String(course.creditHours),
    courseType: course.courseType,
    faculty: course.faculty,
    majors: [...course.majors],
    recommendedSemesters: [...course.recommendedSemesters].sort((a, b) => a - b),
    offeringSeasons: [...course.offeringSeasons],
    prerequisites: [...course.prerequisites],
    lectureSessions: course.requiredSessions ? String(course.requiredSessions.lecture) : "",
    tutorialSessions: course.requiredSessions ? String(course.requiredSessions.tutorial) : "",
    labSessions: course.requiredSessions ? String(course.requiredSessions.lab) : "",
  };
}

function sameMembers<T>(left: readonly T[], right: readonly T[]) {
  const sorted = (values: readonly T[]) => JSON.stringify([...values].sort());
  return sorted(left) === sorted(right);
}

export function toUpdateCourseBody(
  course: CourseCatalogueEntry,
  values: CourseFormValues,
): { body: UpdateCourseBody } | { error: string } {
  const result = toCreateCourseBody(values);
  if ("error" in result) return result;
  const next = result.body;
  const body: UpdateCourseBody = {};

  if (next.code !== course.code) body.code = next.code;
  if (next.name !== course.name) body.name = next.name;
  if (next.creditHours !== course.creditHours) body.creditHours = next.creditHours;
  if (next.courseType !== course.courseType) body.courseType = next.courseType;
  if (next.faculty !== course.faculty) body.faculty = next.faculty;
  if (!sameMembers(next.majors, course.majors)) body.majors = next.majors;
  if (!sameMembers(next.recommendedSemesters, course.recommendedSemesters))
    body.recommendedSemesters = next.recommendedSemesters;
  if (!sameMembers(next.offeringSeasons, course.offeringSeasons))
    body.offeringSeasons = next.offeringSeasons;
  if (!sameMembers(next.prerequisites ?? [], course.prerequisites))
    body.prerequisites = next.prerequisites ?? [];

  const sessionsLeftBlank = [values.lectureSessions, values.tutorialSessions, values.labSessions]
    .map((value) => value.trim())
    .every((value) => value === "");
  const stored = course.requiredSessions ?? null;
  const sessions = next.requiredSessions ?? null;
  const sessionsUnchanged =
    stored === null
      ? sessionsLeftBlank
      : sessions !== null &&
        sessions.lecture === stored.lecture &&
        sessions.tutorial === stored.tutorial &&
        sessions.lab === stored.lab;
  if (!sessionsUnchanged) body.requiredSessions = sessions;

  if (Object.keys(body).length === 0) return { error: "No changes to save for this course." };
  return { body };
}

export function updateCourseErrorMessage(status: number, message?: string): string {
  if (status === 403) return "Only administrators can update courses in the course catalogue.";
  if (status === 404)
    return "This course no longer exists in the catalogue. Reload the catalogue and try again.";
  if ((status === 400 || status === 409) && message) return message;
  return "Could not update the course in the catalogue. Please verify the information and try again.";
}

export function createCourseErrorMessage(status: number, message?: string): string {
  if (status === 403) return "Only administrators can create courses in the course catalogue.";
  if (status === 409)
    return message || "A course with this code already exists in the course catalogue.";
  if (status === 400 && message) return message;
  return "Could not create course in the catalogue. Please verify the information and try again.";
}
