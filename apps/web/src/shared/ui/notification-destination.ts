import type { paths } from "../api/schema";

type Notice =
  paths["/api/notifications"]["get"]["responses"][200]["content"]["application/json"]["items"][number];
/** Also gives previously queued room notices a destination without rewriting audit events. */
export function notificationDestination(notice: Pick<Notice, "actionUrl" | "source" | "type">) {
  if (notice.actionUrl) return notice.actionUrl;
  return notice.source?.area === "rooms" &&
    ["rooms.reservation-created", "rooms.reservation-cancelled"].includes(notice.type)
    ? "/rooms/reservations"
    : null;
}
