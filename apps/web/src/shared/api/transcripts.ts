import { useMutation, useQuery } from "@tanstack/react-query";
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

export async function downloadTranscriptPdf(
  studentId: string | null,
  own: boolean,
  academicYear: string,
) {
  const url = own
    ? `/api/transcripts/me/pdf?academicYear=${encodeURIComponent(academicYear)}`
    : `/api/transcripts/students/${encodeURIComponent(studentId!)}/pdf?academicYear=${encodeURIComponent(academicYear)}`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/pdf",
    },
  });
  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(
      errorBody?.message ??
        (response.status === 403
          ? "You do not have access to download this transcript."
          : "Could not download the transcript PDF."),
    );
  }
  const blob = await response.blob();
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const filename = `transcript-${academicYear.replace("/", "-")}.pdf`;
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
}

export function useDownloadTranscriptPdf() {
  return useMutation({
    mutationFn: async ({
      studentId,
      own,
      academicYear,
    }: {
      studentId: string | null;
      own: boolean;
      academicYear: string;
    }) => {
      await downloadTranscriptPdf(studentId, own, academicYear);
    },
  });
}
