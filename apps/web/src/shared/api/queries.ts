import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import { notify } from "../ui/messages";

export function useOwnProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/accounts/profile");
      if (!data || !response.ok) throw new Error("Could not load your profile. Please try again.");
      return data;
    },
  });
}

export function useNotificationInbox(filter: "all" | "unread", limit: number) {
  return useInfiniteQuery({
    queryKey: ["notifications", filter, limit],
    initialPageParam: null as string | null,
    refetchInterval: 30_000,
    queryFn: async ({ pageParam }) => {
      const { data, response } = await apiClient.GET("/api/notifications", {
        params: { query: { filter, limit, ...(pageParam ? { cursor: pageParam } : {}) } },
      });
      if (!data || !response.ok)
        throw new Error("Could not load your notifications. Please try again.");
      return data;
    },
    getNextPageParam: (page) => page.nextCursor,
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: ["notification-unread-count"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/notifications/unread-count");
      if (!data || !response.ok) throw new Error("Could not check unread notifications.");
      return data.unreadCount;
    },
  });
}

export function useMarkNotificationRead() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { data, response } = await apiClient.PATCH("/api/notifications/{notificationId}/read", {
        params: { path: { notificationId } },
      });
      if (!data || !response.ok)
        throw new Error("Could not mark this notification as read. Please try again.");
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["notifications"] }),
        cache.invalidateQueries({ queryKey: ["notification-unread-count"] }),
      ]);
    },
    onError: (error) => notify.error(error.message),
  });
}
