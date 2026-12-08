import { Link } from "react-router";
import { useEffect, useRef } from "react";
import { RoomManagementError } from "../api/room-conflicts";
import { formatInstant } from "./labels";

/** Staff-only operations supply these conflicts; owner information is fetched on the protected page. */
export function RoomConflictNotice({ error }: { error: unknown }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (error instanceof RoomManagementError && error.conflicts.length) ref.current?.focus();
  }, [error]);
  if (!(error instanceof RoomManagementError) || !error.conflicts.length) return null;
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Affected room reservations"
      className="my-4 min-w-0 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <h3 className="font-semibold">Review affected reservations</h3>
      <p className="mt-2">
        Open each reservation to review it and explicitly cancel it with a reason. Then return to
        this tab and retry your change. Started reservations cannot be cancelled; choose a
        compatible change or wait until they end.
      </p>
      <ul className="mt-3 divide-y divide-amber-200">
        {error.conflicts.map((conflict) => (
          <li key={conflict.reservationId} className="min-w-0 py-3">
            <p className="break-words font-semibold">{conflict.roomCode}</p>
            <p className="mt-1">
              {formatInstant(conflict.startsAt)} – {formatInstant(conflict.endsAt)} · Cairo
            </p>
            <Link
              to={`/room-management/reservations?reservation=${encodeURIComponent(conflict.reservationId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-11 items-center font-semibold underline"
            >
              Review reservation <span className="ml-1">(new tab)</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
