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
import { monthBounds } from "./month";

export function useMyRoomMonth(date: string, view: "upcoming" | "history" | "all") {
  const { first, last } = monthBounds(date);
  return useQuery({
    queryKey: ["rooms", "mine", "month", first, view],
    queryFn: async ({ signal }) => {
      const records = [] as Awaited<ReturnType<typeof getMyRoomReservations>>["items"];
      let offset = 0;
      while (true) {
        const page = await getMyRoomReservations(
          { view, dateFrom: first, dateTo: last, limit: 100, offset },
          signal,
        );
        records.push(...page.items);
        offset += page.items.length;
        if (offset >= page.total) break;
        if (!page.items.length)
          throw new Error("Reservations changed while loading. Please try again.");
      }
      return [...new Map(records.map((record) => [record.id, record])).values()];
    },
    refetchInterval: 30_000,
    retry: false,
  });
}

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
