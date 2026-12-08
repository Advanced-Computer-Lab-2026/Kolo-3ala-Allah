import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "../../shared/api/staff-rooms";

export function useStaffRooms(query: api.RoomCatalogueFilters) {
  return useQuery({
    queryKey: ["rooms", "staff", "catalogue", query],
    queryFn: ({ signal }) => api.getStaffRooms(query, signal),
    retry: false,
  });
}
export function useStaffRoom(id: string | null) {
  return useQuery({
    queryKey: ["rooms", "staff", "room", id],
    enabled: Boolean(id),
    queryFn: ({ signal }) => api.getStaffRoom(id!, signal),
    retry: false,
  });
}
export function useRoomChoices(status: "active" | "all") {
  return useInfiniteQuery({
    queryKey: ["rooms", "staff", "choices", status],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api.getStaffRooms({ status, limit: 50, offset: pageParam }, signal),
    getNextPageParam: (page) =>
      page.offset + page.items.length < page.total ? page.offset + page.limit : undefined,
    retry: false,
  });
}
export function useRoomDiscovery(offset: number, enabled: boolean, q = "") {
  return useQuery({
    queryKey: ["rooms", "staff", "discovery", offset, q],
    enabled,
    queryFn: ({ signal }) => api.getRoomCandidates(offset, signal, q),
    retry: false,
  });
}
export function useStaffRoomPolicy() {
  return useQuery({
    queryKey: ["rooms", "staff", "policy"],
    queryFn: ({ signal }) => api.getStaffRoomPolicy(signal),
    retry: false,
  });
}
export function useStaffReservations(query: api.StaffReservationFilters) {
  return useQuery({
    queryKey: ["rooms", "staff", "reservations", query],
    queryFn: ({ signal }) => api.getStaffReservations(query, signal),
    retry: false,
    refetchInterval: 30_000,
  });
}
export function useStaffBlocks(query: api.RoomBlockFilters) {
  return useQuery({
    queryKey: ["rooms", "staff", "blocks", query],
    queryFn: ({ signal }) => api.getStaffBlocks(query, signal),
    retry: false,
    refetchInterval: 30_000,
  });
}
function useStaffMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn,
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["rooms"] }),
        cache.invalidateQueries({ queryKey: ["notifications"] }),
        cache.invalidateQueries({ queryKey: ["notification-unread-count"] }),
      ]);
    },
  });
}
export const useCreateStaffRoom = () => useStaffMutation(api.createStaffRoom);
export const useEditStaffRoom = () => useStaffMutation(api.editStaffRoom);
export const useReviewStaffRoom = () => useStaffMutation(api.reviewStaffRoom);
export const useEditStaffRoomPolicy = () => useStaffMutation(api.editStaffRoomPolicy);
export const useCancelStaffReservation = () => useStaffMutation(api.cancelStaffReservation);
export const useCreateStaffBlock = () => useStaffMutation(api.createStaffBlock);
export const useRemoveStaffBlock = () => useStaffMutation(api.removeStaffBlock);
