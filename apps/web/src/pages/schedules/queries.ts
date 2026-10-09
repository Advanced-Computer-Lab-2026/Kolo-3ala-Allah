import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type StandardScheduleTemplate =
  paths["/api/schedules/standard-templates"]["get"]["responses"][200]["content"]["application/json"][number];
export type StandardScheduleTemplateUpdate = NonNullable<
  paths["/api/schedules/standard-templates"]["put"]["requestBody"]
>["content"]["application/json"];
export type StandardTemplateOffering =
  paths["/api/schedules/standard-templates/options"]["get"]["responses"][200]["content"]["application/json"][number];

export type StudentScheduleView =
  paths["/api/schedules/my-schedule"]["get"]["responses"][200]["content"]["application/json"];
export type RegisteredCourse =
  paths["/api/schedules/my-schedule/courses/{courseCode}"]["get"]["responses"][200]["content"]["application/json"];
export type ScheduleSlot = NonNullable<RegisteredCourse["lecture"]>;

export function useMySchedule(academicTermId?: string) {
  return useQuery({
    queryKey: ["my-schedule", academicTermId],
    queryFn: async () => {
      const { data, response, error } = await apiClient.GET("/api/schedules/my-schedule", {
        params: {
          query: academicTermId ? { academicTermId } : {},
        },
      });
      if (response.status === 403) {
        const message =
          (error as any)?.message ||
          "Your schedule draft is currently in progress and will become available once marked Ready for Student Review.";
        const code = (error as any)?.code ?? "DRAFT_NOT_READY";
        const err = new Error(message) as Error & { code?: string; status?: number };
        err.code = code;
        err.status = 403;
        throw err;
      }
      if (!data || !response.ok) {
        throw new Error("Could not load your registered schedule. Please try again.");
      }
      return data;
    },
  });
}

export function useRegisteredCourseDetails(courseCode: string | null, academicTermId?: string) {
  return useQuery({
    queryKey: ["my-course-details", courseCode, academicTermId],
    enabled: Boolean(courseCode),
    queryFn: async () => {
      if (!courseCode) return null;
      const { data, response } = await apiClient.GET(
        "/api/schedules/my-schedule/courses/{courseCode}",
        {
          params: {
            path: { courseCode },
            query: academicTermId ? { academicTermId } : {},
          },
        },
      );
      if (!data || !response.ok) {
        throw new Error(`Could not load details for course ${courseCode}.`);
      }
      return data;
    },
  });
}

export function useStandardScheduleTemplates(enabled: boolean) {
  return useQuery({
    queryKey: ["standard-schedule-templates"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/schedules/standard-templates");
      if (!data || !response.ok) throw new Error("Could not load standard schedule templates.");
      return data;
    },
  });
}

export function useUpdateStandardScheduleTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (update: StandardScheduleTemplateUpdate) => {
      const { data, response, error } = await apiClient.PUT("/api/schedules/standard-templates", {
        body: update,
      });
      if (!data || !response.ok)
        throw new Error(error?.message ?? "Could not update the standard schedule template.");
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["standard-schedule-templates"] });
    },
  });
}

export function useStandardTemplateOfferings(template: StandardScheduleTemplate) {
  return useQuery({
    queryKey: [
      "standard-template-offerings",
      template.academicTermId,
      template.major,
      template.semester,
    ],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/schedules/standard-templates/options", {
        params: {
          query: {
            academicTermId: template.academicTermId,
            major: template.major,
            semester: template.semester,
          },
        },
      });
      if (!data || !response.ok) throw new Error("Could not load published course offerings.");
      return data;
    },
  });
}
