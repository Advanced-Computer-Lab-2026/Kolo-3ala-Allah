import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import { advisingStudentsQuery, type AdvisingStudentFilters } from "./advising-student-filters";

export function advisingStudentsQueryKey(search: string, filters: AdvisingStudentFilters) {
  return ["advising-students", advisingStudentsQuery(search, filters)] as const;
}

export async function fetchAdvisingStudents(search: string, filters: AdvisingStudentFilters) {
  const { data, response } = await apiClient.GET("/api/advising/students", {
    params: { query: advisingStudentsQuery(search, filters) },
  });
  if (!data || !response.ok) throw new Error("Could not load advising students.");
  return data;
}

export function useAdvisingStudents(
  search = "",
  filters: AdvisingStudentFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: advisingStudentsQueryKey(search, filters),
    enabled,
    queryFn: () => fetchAdvisingStudents(search, filters),
  });
}

export function useAdvisingStudentFilterOptions(enabled = true) {
  return useQuery({
    queryKey: ["advising-student-filter-options"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/advising/student-filter-options");
      if (!data || !response.ok) throw new Error("Could not load advising student filters.");
      return data;
    },
  });
}

export function useAdvisingStudentDetails(id: string | null) {
  return useQuery({
    queryKey: ["advising-student-details", id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return null;

      const { data, response } = await apiClient.GET("/api/advising/students/{id}", {
        params: {
          path: { id },
        },
      });

      if (!data || !response.ok) {
        throw new Error("Could not load advising student details.");
      }

      return data;
    },
  });
}

export function useAcademicHistory(id: string | null) {
  return useQuery({
    queryKey: ["academic-history", id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (!id) return null;
      const { data, response } = await apiClient.GET("/api/advising/academic-history/{id}", {
        params: { path: { id } },
      });
      if (!data || !response.ok) throw new Error("Could not load the academic history.");
      return data;
    },
  });
}

export function useMandatoryCourseCandidates(id: string | null, enabled = true) {
  return useQuery({
    queryKey: ["mandatory-course-candidates", id],
    enabled: Boolean(id) && enabled,
    queryFn: async () => {
      if (!id) return null;

      const { data, response } = await apiClient.GET(
        "/api/advising/students/{id}/mandatory-course-candidates",
        {
          params: {
            path: { id },
          },
        },
      );

      if (!data || !response.ok) {
        throw new Error("Could not load mandatory-course candidates.");
      }

      return data;
    },
  });
}

export function useSubmitMandatoryCourseRemovalRequest(studentId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { courseCode: string; reason: string }) => {
      if (!studentId) throw new Error("Select an advising student first.");

      const { data, error, response } = await apiClient.POST(
        "/api/advising/students/{id}/mandatory-course-removal-requests",
        {
          params: { path: { id: studentId } },
          body: input,
        },
      );

      if (!data || !response.ok)
        throw new Error(
          error && typeof error === "object" && "message" in error
            ? String(error.message)
            : "Could not submit the removal request.",
        );

      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["mandatory-course-candidates", studentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["advising-students"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["advising-student-details", studentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["mandatory-course-removal-requests"],
        }),
      ]);
    },
  });
}
