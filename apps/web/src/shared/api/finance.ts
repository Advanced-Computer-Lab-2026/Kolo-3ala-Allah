import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";

export function useWallet() {
  return useQuery({
    queryKey: ["finance", "wallet"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/wallet");
      if (!data || !response.ok) throw new Error("Could not load your wallet.");
      return data;
    },
  });
}

export function useApprovedExtraHours(studentUserId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "approved", studentUserId],
    enabled: Boolean(studentUserId),
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/extra-hours/approved");
      if (!data || !response.ok) throw new Error("Could not load approved extra-hours requests.");
      return data;
    },
  });
}

export function useMyExtraHoursHistory(studentUserId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "history", studentUserId],
    enabled: Boolean(studentUserId),
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/finance/extra-hours/history");
      if (!data || !response.ok) throw new Error("Could not load your extra-hours history.");
      return data;
    },
  });
}

export function useExtraHoursReceipt(requestId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "receipt", requestId],
    enabled: Boolean(requestId),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/finance/extra-hours/{id}/receipt",
        { params: { path: { id: requestId! } } },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not load this payment document."));
      }
      return data;
    },
  });
}

function apiErrorMessage(error: unknown, fallback: string) {
  return error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
    ? error.message
    : fallback;
}

export function useExtraCreditHoursContext(studentId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "context", studentId],
    enabled: Boolean(studentId),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/finance/extra-hours/context", {
        params: { query: { studentId: studentId! } },
      });
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not load extra credit hours."));
      }
      return data;
    },
  });
}

export function useRequestExtraCreditHours(studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { courseCodes: string[]; requestedHours: number }) => {
      const { data, error, response } = await apiClient.POST("/api/finance/extra-hours", {
        body: { studentId, ...input },
      });
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not request extra credit hours."));
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "context", studentId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "mine", studentId],
      });
    },
  });
}

export function useAdvisorExtraHoursRequests(studentId: string) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "mine", studentId],
    enabled: Boolean(studentId),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/finance/extra-hours/mine", {
        params: { query: { studentId } },
      });
      if (!data || !response.ok)
        throw new Error(apiErrorMessage(error, "Could not load your extra-hours requests."));
      return data;
    },
  });
}

export function useWithdrawExtraHoursRequest(studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/{id}/withdraw",
        {
          params: { path: { id } },
        },
      );
      if (!data || !response.ok)
        throw new Error(apiErrorMessage(error, "Could not withdraw this request."));
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "mine", studentId],
      });
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "search"] });
    },
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "mine", studentId],
      });
    },
  });
}

export function useRequestExtraHoursReversal(studentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/{id}/request-reversal",
        { params: { path: { id } } },
      );
      if (!data || !response.ok)
        throw new Error(apiErrorMessage(error, "Could not request this cancellation."));
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "mine", studentId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "financial-records"],
      });
    },
  });
}

export type ExtraHoursSearchFilters = {
  advisorId?: string;
  decision?: "pending" | "approved" | "rejected";
  settlementOption?: "pay-now" | "next-installment";
  settlementStatus?: "outstanding" | "settled" | "cancelled";
};

export function useExtraHoursRequestingAdvisors(studentId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "advisors", studentId],
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/finance/extra-hours/advisors", {
        params: { query: studentId ? { studentId } : {} },
      });
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not load requesting Advisors."));
      }
      return data;
    },
  });
}

export function useExtraHoursSearch(
  studentId: string | null,
  filters: ExtraHoursSearchFilters = {},
) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "search", studentId, filters],
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET("/api/finance/extra-hours", {
        params: {
          query: {
            ...(studentId ? { studentId } : {}),
            ...filters,
          },
        },
      });
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not search extra-hours requests."));
      }
      return data;
    },
  });
}

export type ExtraHoursFinancialRecordSearchCriterion =
  | "studentId"
  | "requestId"
  | "transactionReference"
  | "deferredChargeReference";

export type ExtraHoursFinancialRecordFilters = {
  dateFrom?: string;
  dateTo?: string;
  settlementOption?: "pay-now" | "next-installment";
  status?: "outstanding" | "settled" | "cancelled";
  paymentMethod?: "wallet" | "gateway";
  awaitingReversal?: "true";
};

export type ExtraHoursFinancialRecordSearch = {
  criterion?: ExtraHoursFinancialRecordSearchCriterion;
  value?: string;
  filters?: ExtraHoursFinancialRecordFilters;
};

export function useExtraHoursFinancialRecordSearch(search: ExtraHoursFinancialRecordSearch | null) {
  const filters = search?.filters ?? {};
  return useQuery({
    queryKey: [
      "finance",
      "extra-hours",
      "financial-records",
      "search",
      search?.criterion ?? null,
      search?.value ?? null,
      filters.dateFrom ?? null,
      filters.dateTo ?? null,
      filters.settlementOption ?? null,
      filters.status ?? null,
      filters.paymentMethod ?? null,
      filters.awaitingReversal ?? null,
    ],
    enabled: Boolean(search),
    queryFn: async () => {
      const query: Record<string, string> = { ...filters };
      if (search?.criterion && search.value) query[search.criterion] = search.value;
      const { data, error, response } = await apiClient.GET(
        "/api/finance/extra-hours/financial-records",
        {
          params: { query },
        },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not search extra-hours financial records."));
      }
      return data;
    },
  });
}

/**
 * Per-term extra-hours finance summary for Coordinator/Administrator. `termId` is optional:
 * the server selects the active term (or the most recent one) and reports it in
 * `selectedTermId`, so the page's first paint needs a single request.
 */
export function useExtraHoursFinanceSummary(termId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "finance-summary", termId ?? "current"],
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/finance/extra-hours/finance-summary",
        { params: { query: termId ? { termId } : {} } },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not load the extra-hours finance summary."));
      }
      return data;
    },
  });
}

export function useExtraHoursFinancialRecordDetail(requestId: string | null) {
  return useQuery({
    queryKey: ["finance", "extra-hours", "financial-records", "detail", requestId],
    enabled: Boolean(requestId),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/finance/extra-hours/financial-records/{requestId}",
        {
          params: { path: { requestId: requestId! } },
        },
      );
      if (response.status === 404) {
        throw new Error("Extra-hours financial record not found.");
      }
      if (!data || !response.ok) {
        throw new Error(
          apiErrorMessage(error, "Could not load this extra-hours financial record."),
        );
      }
      return data;
    },
  });
}

export function useDeclineExtraHoursReversalRequest(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/financial-records/{requestId}/reversal-request/decline",
        { params: { path: { requestId } } },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not decline this cancellation request."));
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "financial-records"],
      });
    },
  });
}

export function useReverseExtraHoursRequest(requestId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/financial-records/{requestId}/reversal",
        { params: { path: { requestId } } },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not reverse this extra-hours charge."));
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["finance", "wallet"] });
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "history"] });
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "financial-records"],
      });
    },
  });
}

export function useDecideExtraHoursRequest(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      decision: "approved" | "rejected";
      responseNote: string;
    }) => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/{id}/decision",
        {
          params: { path: { id: input.id } },
          body: { decision: input.decision, responseNote: input.responseNote },
        },
      );
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not save the extra-hours decision."));
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "search", studentId],
      });
    },
  });
}

export function useConfirmDeferredExtraHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/{id}/defer",
        { params: { path: { id } } },
      );
      if (!data || !response.ok)
        throw new Error(
          apiErrorMessage(error, "Could not add this amount to your next installment."),
        );
      return data;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "history"] });
    },
  });
}

export function useConfirmPaidExtraHours() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; method: "wallet" | "gateway" }) => {
      const { data, error, response } = await apiClient.POST("/api/finance/extra-hours/{id}/pay", {
        params: { path: { id: input.id } },
        body: { method: input.method },
      });
      if (!data || !response.ok) {
        throw new Error(apiErrorMessage(error, "Could not pay this extra-hours request."));
      }
      return data;
    },
    onError: (_error, input) => {
      if (input.method === "gateway")
        void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "history"] });
      if ("paymentMethod" in result && result.paymentMethod === "wallet")
        void queryClient.invalidateQueries({ queryKey: ["finance", "wallet"] });
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "stripe-checkout"],
      });
    },
  });
}

export function useCancelStripeCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/{id}/cancel-checkout",
        { params: { path: { id } } },
      );
      if (!data || !response.ok)
        throw new Error(apiErrorMessage(error, "Could not cancel Stripe Checkout."));
      return data;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
      void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "history"] });
      void queryClient.invalidateQueries({
        queryKey: ["finance", "extra-hours", "stripe-checkout"],
      });
    },
  });
}

export function useStripeCheckoutStatuses(
  studentUserId: string | null,
  hasActiveCheckout: boolean,
) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["finance", "extra-hours", "stripe-checkout", studentUserId],
    enabled: Boolean(studentUserId) && hasActiveCheckout,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.some((row) => row.checkoutStatus === "processing") ? 5000 : false,
    queryFn: async () => {
      const { data, error, response } = await apiClient.POST(
        "/api/finance/extra-hours/sync-checkout",
      );
      if (!data || !response.ok)
        throw new Error(apiErrorMessage(error, "Could not check Stripe payment status."));
      if (
        !data.length ||
        data.some((row) => row.checkoutStatus === "paid" || row.checkoutStatus === "cancelled")
      ) {
        void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "approved"] });
        void queryClient.invalidateQueries({ queryKey: ["finance", "extra-hours", "history"] });
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
      return data;
    },
  });
}
