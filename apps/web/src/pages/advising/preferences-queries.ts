import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";

export type PreferencesView = NonNullable<Awaited<ReturnType<typeof loadPreferences>>>;
export type PreferencesInput =
  import("../../shared/api/schema").paths["/api/advising/preferences"]["put"]["requestBody"]["content"]["application/json"];
export type Preference = PreferencesInput["preferences"][number];

async function loadPreferences() {
  const { data, error, response } = await apiClient.GET("/api/advising/preferences");
  if (!data || !response.ok)
    throw new Error(error?.message ?? "Could not load scheduling preferences.");
  return data;
}
export function useSchedulingPreferences(enabled: boolean) {
  return useQuery({
    queryKey: ["scheduling-preferences"],
    enabled,
    refetchOnWindowFocus: false,
    queryFn: loadPreferences,
  });
}
export function useSaveSchedulingPreferences() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (body: PreferencesInput) => {
      const { data, error, response } = await apiClient.PUT("/api/advising/preferences", { body });
      if (!data || !response.ok)
        throw new Error(error?.message ?? "Could not save scheduling preferences.");
      return data;
    },
    onSuccess: (data) => {
      cache.setQueryData(["scheduling-preferences"], data);
      void cache.invalidateQueries({ queryKey: ["student-scheduling-preferences"] });
      notify.success("Scheduling preferences saved.");
    },
  });
}

async function loadStudentPreferences(studentId: string) {
  const { data, error, response } = await apiClient.GET(
    "/api/advising/students/{studentId}/preferences",
    { params: { path: { studentId } } },
  );
  // No current advising term (or no advising record) means there is nothing to show.
  if (response.status === 404) return null;
  if (!data || !response.ok)
    throw new Error(error?.message ?? "Could not load student scheduling preferences.");
  return data;
}

export function useStudentSchedulingPreferences(studentId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["student-scheduling-preferences", studentId],
    enabled: Boolean(studentId) && enabled,
    queryFn: () => (studentId ? loadStudentPreferences(studentId) : null),
  });
}
