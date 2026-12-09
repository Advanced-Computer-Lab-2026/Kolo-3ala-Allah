type Hours = { day: number; startTime: string; endTime: string };
/** Permissions restrict physical hours; occupancy is always subtracted at request time. */
export function reservationOpeningHours(room: {
  openingHours: readonly Hours[];
  reservationMode?: string | null;
  reservationHours?: readonly Hours[];
}) {
  if (room.reservationMode === "closed") return [];
  if (room.reservationMode !== "selected-weekly") return room.openingHours;
  return room.openingHours.flatMap((open) =>
    (room.reservationHours ?? []).flatMap((allowed) => {
      const startTime = open.startTime > allowed.startTime ? open.startTime : allowed.startTime;
      const endTime = open.endTime < allowed.endTime ? open.endTime : allowed.endTime;
      return open.day === allowed.day && startTime < endTime
        ? [{ day: open.day, startTime, endTime }]
        : [];
    }),
  );
}
