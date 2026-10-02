import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { paths } from "./schema";

export type WeeklySchedule =
  paths["/api/schedules/me"]["get"]["responses"][200]["content"]["application/json"];
export type CalendarSession = NonNullable<WeeklySchedule["schedule"]>["sessions"][number];

export const scheduleUnavailableMessages = {
  "no-current-term": "No current academic term has been assigned. Contact the university for help.",
  "no-schedule": "No schedule has been created for the current term yet.",
  "not-released":
    "Your schedule is not available for review yet. It will appear once it is complete, validated and released by staff.",
};

export function useScheduleStudents(enabled: boolean) {
  return useQuery({
    queryKey: ["schedule-students"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/schedules/students");
      if (!data || !response.ok) throw new Error("Could not load students. Please try again.");
      return data;
    },
  });
}

export function useWeeklySchedule(studentId: string | null, own: boolean) {
  return useQuery({
    queryKey: ["weekly-schedule", own ? "me" : studentId],
    enabled: own || Boolean(studentId),
    queryFn: async () => {
      const result = own
        ? await apiClient.GET("/api/schedules/me")
        : await apiClient.GET("/api/schedules/students/{studentId}", {
            params: { path: { studentId: studentId! } },
          });
      if (!result.data || !result.response.ok)
        throw new Error(
          result.response.status === 403
            ? "You do not have access to this student's schedule."
            : "Could not load the weekly schedule. Please try again.",
        );
      return result.data;
    },
  });
}
