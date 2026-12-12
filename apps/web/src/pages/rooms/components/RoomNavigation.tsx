import { NavLink, useSearchParams } from "react-router";
import { EventsDrawer, focusDrawerTitle } from "../../events/EventsDrawer";
import { useAccount } from "../../accounts/session";
import { Icon } from "../../../shared/ui/Icon";
import { glassButton } from "../../../shared/ui/styles";

const bookingLinks = [
  ["/rooms", "Reserve a room"],
  ["/rooms/reservations", "My reservations"],
] as const;

const hallLinks = [
  ["/rooms/halls", "Request a hall"],
  ["/rooms/hall-requests", "My hall requests"],
] as const;

const managementLinks = [
  ["/room-management", "Rooms"],
  ["/room-management/reservations", "Reservations"],
  ["/room-management/hall-requests", "Hall requests"],
  ["/room-management/closures", "Closures"],
  ["/room-management/policy", "Booking limits"],
] as const;

export function RoomNavigation({ staff = false }: { staff?: boolean }) {
  const account = useAccount().data;
  const [params, setParams] = useSearchParams();
  const selection = params.get("events");
  const canOpenEvents = !staff && account?.role === "advisor";
  const links = staff
    ? managementLinks
    : [...bookingLinks, ...(account?.role === "advisor" || account?.clubHead ? hallLinks : [])];

  function selectEvent(eventId: string | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (eventId) next.set("events", eventId);
        else next.delete("events");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
    if (selection && eventId) requestAnimationFrame(focusDrawerTitle);
  }

  return (
    <>
      <nav
        aria-label={staff ? "Room management" : "Room booking"}
        className="mb-4 border-b border-line"
      >
        <ul className="flex flex-wrap gap-x-2">
          {links.map(([to, label]) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                className="inline-flex min-h-11 items-center border-b-2 border-transparent px-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-wash hover:text-ink aria-[current=page]:border-accent aria-[current=page]:bg-wash aria-[current=page]:text-secondary motion-reduce:transition-none sm:px-3"
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {canOpenEvents && (
        <>
          <button
            type="button"
            className={`${glassButton} mb-3 min-h-11`}
            aria-haspopup="dialog"
            onClick={() => selectEvent("all")}
          >
            <Icon name="calendar" className="shrink-0" />
            Events
            <Icon name="chevronRight" className="shrink-0" />
          </button>
          {selection && (
            <EventsDrawer
              key={account.id}
              userId={account.id}
              selection={selection}
              onSelect={selectEvent}
              onClose={() => selectEvent(null)}
            />
          )}
        </>
      )}
    </>
  );
}
