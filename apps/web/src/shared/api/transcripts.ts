import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";

export function useAttendedYears(studentId: string | null, own: boolean) {
  return useQuery({
    queryKey: ["transcript-years", own ? "me" : studentId],
    enabled: own || Boolean(studentId),
    queryFn: async () => {
      const result = own
        ? await apiClient.GET("/api/transcripts/me/academic-years")
        : await apiClient.GET("/api/transcripts/students/{studentId}/academic-years", {
            params: { path: { studentId: studentId! } },
          });
      if (!result.data || !result.response.ok)
        throw new Error("Could not load attended academic years.");
      return result.data;
    },
  });
}

export function useTranscript(studentId: string | null, own: boolean, academicYear: string | null) {
  return useQuery({
    queryKey: ["transcript", own ? "me" : studentId, academicYear],
    enabled: Boolean(academicYear) && (own || Boolean(studentId)),
    queryFn: async () => {
      const result = own
        ? await apiClient.GET("/api/transcripts/me", {
            params: { query: { academicYear: academicYear! } },
          })
        : await apiClient.GET("/api/transcripts/students/{studentId}", {
            params: { path: { studentId: studentId! }, query: { academicYear: academicYear! } },
          });
      if (!result.data || !result.response.ok)
        throw new Error(
          result.response.status === 403
            ? "You do not have access to this transcript."
            : "Could not load the transcript.",
        );
      return result.data;
    },
  });
}
