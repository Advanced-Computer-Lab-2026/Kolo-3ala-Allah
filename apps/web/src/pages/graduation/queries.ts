import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type GraduationPlanContext =
  paths["/api/graduation/students/{studentUserId}/plan-context"]["get"]["responses"][200]["content"]["application/json"];

export type GraduationPlanView =
  paths["/api/graduation/plans"]["post"]["responses"][201]["content"]["application/json"];

export function graduationPlanContextQueryKey(studentUserId: string | null) {
  return ["graduation-plan-context", studentUserId] as const;
}

export function graduationPlanQueryKey(studentUserId: string | null) {
  return ["graduation-plan", studentUserId] as const;
}

export type GraduationPlanListItem =
  paths["/api/graduation/plans"]["get"]["responses"][200]["content"]["application/json"][number];

export function graduationPlansQueryKey() {
  return ["graduation-plans"] as const;
}

// Requirement 110: Advisors see the plans they created (private drafts included);
// Coordinators see every submitted, accepted or rejected plan from all advisors.
export function useGraduationPlans(enabled = true) {
  return useQuery({
    queryKey: graduationPlansQueryKey(),
    enabled,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/graduation/plans");
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not load graduation plans.",
        );
      }
      return data;
    },
  });
}

export function useGraduationPlanContext(studentUserId: string | null) {
  return useQuery({
    queryKey: graduationPlanContextQueryKey(studentUserId),
    enabled: Boolean(studentUserId),
    queryFn: async () => {
      if (!studentUserId) return null;
      const { data, error, response } = await apiClient.GET(
        "/api/graduation/students/{studentUserId}/plan-context",
        {
          params: { path: { studentUserId } },
        },
      );
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not load graduation plan context.",
        );
      }
      return data;
    },
  });
}

export function useGraduationPlan(studentUserId: string | null) {
  return useQuery({
    queryKey: graduationPlanQueryKey(studentUserId),
    enabled: Boolean(studentUserId),
    queryFn: async () => {
      if (!studentUserId) return null;
      const { data, error, response } = await apiClient.GET(
        "/api/graduation/students/{studentUserId}/plan",
        {
          params: { path: { studentUserId } },
        },
      );
      if (!response.ok) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not load graduation plan.",
        );
      }
      return data ?? null;
    },
  });
}

export function useCreateGraduationPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      studentUserId: string;
      terms: Array<{
        termId?: string | null;
        season: "winter" | "spring" | "summer";
        academicYear: string;
        courseCodes: string[];
      }>;
      exitExamCourseCode?: string | null;
      approvedCreditHourLimit?: number | null;
      isDraft?: boolean;
    }) => {
      const { data, error, response } = await apiClient.POST("/api/graduation/plans", {
        body: input,
      });
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not create graduation plan.",
        );
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: graduationPlanContextQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({
        queryKey: graduationPlanQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({ queryKey: graduationPlansQueryKey() });
    },
  });
}

export function useUpdateGraduationPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      planId,
      input,
    }: {
      planId: string;
      input: {
        terms: Array<{
          termId?: string | null;
          season: "winter" | "spring" | "summer";
          academicYear: string;
          courseCodes: string[];
        }>;
        exitExamCourseCode?: string | null;
        approvedCreditHourLimit?: number | null;
        isDraft?: boolean;
      };
    }) => {
      const { data, error, response } = await apiClient.PUT("/api/graduation/plans/{planId}", {
        params: { path: { planId } },
        body: input,
      });
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not update graduation plan.",
        );
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: graduationPlanContextQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({
        queryKey: graduationPlanQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({ queryKey: graduationPlansQueryKey() });
    },
  });
}

export function useSubmitGraduationPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ planId, studentUserId }: { planId: string; studentUserId: string }) => {
      const { data, error, response } = await apiClient.POST(
        "/api/graduation/plans/{planId}/submit",
        {
          params: { path: { planId } },
        },
      );
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not submit graduation plan.",
        );
      }
      return { ...data, studentUserId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: graduationPlanContextQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({
        queryKey: graduationPlanQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({ queryKey: graduationPlansQueryKey() });
    },
  });
}

export function useDeleteGraduationPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ planId, studentUserId }: { planId: string; studentUserId: string }) => {
      const { data, error, response } = await apiClient.DELETE("/api/graduation/plans/{planId}", {
        params: { path: { planId } },
      });
      if (!response.ok || !data) {
        throw new Error(
          (error as { message?: string })?.message ?? "Could not delete graduation plan.",
        );
      }
      return { ...data, studentUserId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: graduationPlanContextQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({
        queryKey: graduationPlanQueryKey(data.studentUserId),
      });
      queryClient.invalidateQueries({ queryKey: graduationPlansQueryKey() });
    },
  });
}
