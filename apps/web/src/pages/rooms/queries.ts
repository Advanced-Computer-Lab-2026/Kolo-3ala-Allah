import { eventQueryKey } from "../../shared/api/events";
import { findHalls } from "../../shared/api/halls";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getRoomPolicy,
  getRoomAvailability,
  getMyRoomReservations,
  reserveRoom,
  cancelRoomReservation,
  type RoomSearch,
  type ReservationFilters,
} from "../../shared/api/rooms";
export function useRoomPolicy(enabled: boolean) {
  return useQuery({
    queryKey: ["rooms", "policy"],
    enabled,
    queryFn: ({ signal }) => getRoomPolicy(signal),
    staleTime: 30_000,
    retry: false,
  });
}
export function useRoomAvailability(input: RoomSearch | null, enabled: boolean, hall = false) {
  return useQuery({
    queryKey: ["rooms", hall ? "hall-availability" : "availability", input],
    enabled: enabled && input !== null,
    queryFn: ({ signal }) => (hall ? findHalls : getRoomAvailability)(input!, signal),
    staleTime: 0,
    retry: false,
  });
}
export function useMyRoomReservations(input: ReservationFilters, enabled: boolean) {
  return useQuery({
    queryKey: ["rooms", "mine", input],
    enabled,
    queryFn: ({ signal }) => getMyRoomReservations(input, signal),
    refetchInterval: 30_000,
    retry: false,
  });
}
function useRefreshRooms() {
  const cache = useQueryClient();
  return async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["rooms"] }),
      cache.invalidateQueries({ queryKey: eventQueryKey }),
      cache.invalidateQueries({ queryKey: ["notifications"] }),
      cache.invalidateQueries({ queryKey: ["notification-unread-count"] }),
    ]);
  };
}
export function useReserveRoom() {
  const refresh = useRefreshRooms();
  return useMutation({ mutationFn: reserveRoom, retry: false, onSuccess: refresh });
}
export function useCancelRoomReservation() {
  const refresh = useRefreshRooms();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cancelRoomReservation(id, reason),
    retry: false,
    onSuccess: refresh,
  });
}
