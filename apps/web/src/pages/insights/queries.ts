import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type InsightsFilters = NonNullable<
  paths["/api/insights/trends"]["get"]["parameters"]["query"]
>;
export type InsightsTrendsResponse =
  paths["/api/insights/trends"]["get"]["responses"][200]["content"]["application/json"];
export type InsightsSummaryId =
  paths["/api/insights/summaries/{summaryId}"]["get"]["parameters"]["path"]["summaryId"];
export type InsightsSummaryDetailResponse =
  paths["/api/insights/summaries/{summaryId}"]["get"]["responses"][200]["content"]["application/json"];
export type GroupAnalysisResponse =
  paths["/api/insights/group-analysis"]["get"]["responses"][200]["content"]["application/json"];
export type StudentRecommendationsResponse =
  paths["/api/insights/students/{studentId}/recommendations"]["get"]["responses"][200]["content"]["application/json"];

export class InsightsApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "InsightsApiError";
    this.status = status;
  }
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) {
      return record.message;
    }
    if (typeof record.error === "string" && record.error.trim()) {
      return record.error;
    }
  }
  return fallback;
}

export function cleanInsightsFilters(filters?: InsightsFilters): InsightsFilters {
  const cleaned: InsightsFilters = {};
  if (filters?.major?.trim()) cleaned.major = filters.major.trim();
  if (typeof filters?.semester === "number" && Number.isInteger(filters.semester)) {
    cleaned.semester = filters.semester;
  }
  if (filters?.studentType) cleaned.studentType = filters.studentType;
  if (filters?.academicTermId?.trim()) cleaned.academicTermId = filters.academicTermId.trim();
  return cleaned;
}

/** Formats a UTC ISO timestamp explicitly in UTC so AI freshness metadata is unambiguous. */
export function formatUtcInstant(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
  return `${formatted} UTC`;
}

export function insightsTrendsQueryKey(filters?: InsightsFilters) {
  return ["insights-trends", cleanInsightsFilters(filters)] as const;
}

export function insightsSummaryDetailQueryKey(
  summaryId: InsightsSummaryId | null,
  filters?: InsightsFilters,
) {
  return ["insights-summary-detail", summaryId, cleanInsightsFilters(filters)] as const;
}

export function insightsGroupAnalysisQueryKey(filters?: InsightsFilters) {
  return ["insights-group-analysis", cleanInsightsFilters(filters)] as const;
}

export function studentRecommendationsQueryKey(studentId: string | null) {
  return ["insights-student-recommendations", studentId] as const;
}

export function useInsightsTrends(filters?: InsightsFilters, enabled = true) {
  const query = cleanInsightsFilters(filters);

  return useQuery({
    queryKey: insightsTrendsQueryKey(query),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await apiClient.GET("/api/insights/trends", {
        signal,
        params: { query },
      });
      if (!data || !response.ok) {
        throw new InsightsApiError(
          extractErrorMessage(error, "Could not load academic insights."),
          response.status,
        );
      }
      return data;
    },
  });
}

export function useInsightsSummaryDetail(
  summaryId: InsightsSummaryId | null,
  filters?: InsightsFilters,
  enabled = false,
) {
  const query = cleanInsightsFilters(filters);

  return useQuery({
    queryKey: insightsSummaryDetailQueryKey(summaryId, query),
    enabled: Boolean(summaryId) && enabled,
    queryFn: async ({ signal }) => {
      if (!summaryId) return null;
      const { data, error, response } = await apiClient.GET("/api/insights/summaries/{summaryId}", {
        signal,
        params: {
          path: { summaryId },
          query,
        },
      });
      if (!data || !response.ok) {
        throw new InsightsApiError(
          extractErrorMessage(error, "Could not load students for this group."),
          response.status,
        );
      }
      return data;
    },
  });
}

export function useGroupAnalysis(filters: InsightsFilters, enabled: boolean) {
  const query = cleanInsightsFilters(filters);

  return useQuery({
    queryKey: insightsGroupAnalysisQueryKey(query),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await apiClient.GET("/api/insights/group-analysis", {
        signal,
        params: { query },
      });
      if (!data || !response.ok) {
        throw new InsightsApiError(
          extractErrorMessage(error, "Could not load cached group AI analysis."),
          response.status,
        );
      }
      if (
        !data.canRegenerate ||
        data.scope.studentCount === 0 ||
        (data.analysis && !data.analysis.isStale)
      ) {
        return { analysis: data.analysis };
      }

      try {
        const generated = await apiClient.POST("/api/insights/group-analysis/regenerate", {
          body: query,
          signal,
        });
        if (!generated.data || !generated.response.ok) {
          throw new InsightsApiError(
            extractErrorMessage(generated.error, "Could not generate the AI summary."),
            generated.response.status,
          );
        }
        return { analysis: generated.data.analysis };
      } catch (error) {
        signal.throwIfAborted();
        return {
          analysis: data.analysis,
          generationError:
            error instanceof Error ? error.message : "Could not generate the AI summary.",
        };
      }
    },
  });
}

export function useStudentRecommendations(studentId: string | null, enabled = true) {
  return useQuery({
    queryKey: studentRecommendationsQueryKey(studentId),
    enabled: Boolean(studentId) && enabled,
    retry: (failureCount, error) => {
      if (error instanceof InsightsApiError && (error.status === 403 || error.status === 404)) {
        return false;
      }
      return failureCount < 1;
    },
    queryFn: async ({ signal }) => {
      if (!studentId) return null;
      const { data, error, response } = await apiClient.GET(
        "/api/insights/students/{studentId}/recommendations",
        {
          signal,
          params: {
            path: { studentId },
          },
        },
      );
      if (!data || !response.ok) {
        throw new InsightsApiError(
          extractErrorMessage(error, "Could not load student recommendations."),
          response.status,
        );
      }
      return data;
    },
  });
}

export function useRegenerateStudentRecommendations(studentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await apiClient.POST(
        "/api/insights/students/{studentId}/recommendations/regenerate",
        {
          params: {
            path: { studentId },
          },
        },
      );
      if (!data || !response.ok) {
        throw new InsightsApiError(
          extractErrorMessage(
            error,
            "Could not generate student recommendation. Please try again.",
          ),
          response.status,
        );
      }
      return data;
    },
    onSuccess: async (data) => {
      queryClient.setQueryData(studentRecommendationsQueryKey(studentId), data);
      await queryClient.invalidateQueries({
        queryKey: studentRecommendationsQueryKey(studentId),
      });
    },
  });
}
