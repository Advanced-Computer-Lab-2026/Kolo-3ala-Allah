import type { ClientSession } from "mongoose";
import { notifications } from "../notifications/service.js";
import type { ReservationView } from "./reservation-contract.js";

const cairoTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "shortOffset",
  hourCycle: "h23",
});
export async function notifyRoomReservation(
  kind: "created" | "cancelled",
  reservation: ReservationView,
  organizerId: string | null | undefined,
  occurredAt: Date,
  session: ClientSession,
) {
  // Legacy occupancy may have no owner; never guess a notification recipient.
  if (!organizerId?.trim()) return;
  const room = reservation.roomCode ? `Room ${reservation.roomCode}` : "Your room";
  const time = `${cairoTime.format(new Date(reservation.startsAt))}–${cairoTime.format(new Date(reservation.endsAt))} (Cairo time)`;
  await notifications.publish(
    {
      eventId: `rooms:reservation:${reservation.id}:${kind}`,
      recipientUserId: organizerId,
      type: `rooms.reservation-${kind}`,
      title: kind === "created" ? "Room reservation confirmed" : "Room reservation cancelled",
      body: `${room}: ${time}.${kind === "cancelled" && reservation.cancellationReason ? ` Reason: ${reservation.cancellationReason}` : ""}`,
      occurredAt: occurredAt.toISOString(),
      // Step 6 will add a real destination. Existing inbox renders this notice without a broken link.
      actionUrl: null,
      source: { area: "rooms", entityId: reservation.id },
    },
    { session },
  );
}
