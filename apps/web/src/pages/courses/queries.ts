import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";
import {
  createCourseErrorMessage,
  type CourseCatalogueEntry,
  type CreateCourseBody,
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
