import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";

export function useAccount() {
  return useQuery({
    queryKey: ["account"],
    retry: false,
    staleTime: 0,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/accounts/session");
      if (response.status === 401) return null;
      if (!data || !response.ok) throw new Error("Could not check your session. Please try again.");
      return data.user;
    },
  });
}

export function safeReturnTo(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\s]/.test(value) ||
    /^\/(login|reset-password)(\/|[?#]|$)/i.test(value)
  )
    return "/";
  return value;
}
