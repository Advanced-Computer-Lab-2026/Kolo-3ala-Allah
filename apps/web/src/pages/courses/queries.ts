import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";
import {
  createCourseErrorMessage,
  updateCourseErrorMessage,
  type CourseCatalogueEntry,
  type CreateCourseBody,
  type UpdateCourseBody,
} from "./course-form";

export async function createCourse(body: CreateCourseBody): Promise<CourseCatalogueEntry> {
  const { data, error, response } = await apiClient.POST("/api/courses", { body });
  if (!data || !response.ok) {
    throw new Error(
      createCourseErrorMessage(response.status, (error as { message?: string })?.message),
    );
  }
  return data;
}

export function useCreateCourse() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: createCourse,
    onSuccess: async (course) => {
      notify.success(`Course ${course.code} - ${course.name} created successfully.`);
      await cache.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (error) => notify.error(error.message),
  });
}

export async function updateCourse({
  courseId,
  body,
}: {
  courseId: string;
  body: UpdateCourseBody;
}): Promise<CourseCatalogueEntry> {
  const { data, error, response } = await apiClient.PATCH("/api/courses/{courseId}", {
    params: { path: { courseId } },
    body,
  });
  if (!data || !response.ok) {
    throw new Error(
      updateCourseErrorMessage(response.status, (error as { message?: string })?.message),
    );
  }
  return data;
}

export function useUpdateCourse() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: updateCourse,
    onSuccess: async (course) => {
      notify.success(`Course ${course.code} - ${course.name} updated successfully.`);
      await cache.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (error) => notify.error(error.message),
  });
}

export async function deleteCourse(course: CourseCatalogueEntry): Promise<CourseCatalogueEntry> {
  const { error, response } = await apiClient.DELETE("/api/courses/{courseId}", {
    params: { path: { courseId: course.id } },
  });
  if (!response.ok) {
    throw new Error(
      (error as { message?: string } | undefined)?.message ??
        "Could not delete this course from the catalogue.",
    );
  }
  return course;
}

export function useDeleteCourse() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: deleteCourse,
    onSuccess: async (course) => {
      notify.success(`Course ${course.code} - ${course.name} deleted from the catalogue.`);
      await cache.invalidateQueries({ queryKey: ["courses"] });
    },
    onError: (error) => notify.error(error.message),
  });
}

export function useCourses(enabled = true) {
  return useQuery({
    queryKey: ["courses"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/courses");
      if (!data || !response.ok) {
        throw new Error("Could not load course catalogue. Please try again.");
      }
      return data;
    },
  });
}

export async function previewCourseCsv(csv: string) {
  const { data, error, response } = await apiClient.POST("/api/courses/import/preview", {
    body: { csv },
  });
  if (!data || !response.ok)
    throw new Error(
      (error as { message?: string } | undefined)?.message ?? "Could not preview this CSV.",
    );
  return data;
}

export async function importCourseCsv(csv: string, previewToken: string) {
  const { data, error, response } = await apiClient.POST("/api/courses/import", {
    body: { csv, previewToken },
  });
  if (!data || !response.ok) {
    const message =
      (error as { message?: string } | undefined)?.message ?? "Could not import this CSV.";
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data;
}
