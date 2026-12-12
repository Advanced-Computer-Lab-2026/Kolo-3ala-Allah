import { NavLink } from "react-router";
import { useAccount } from "../../accounts/session";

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
  const links = staff
    ? managementLinks
    : [
        ...bookingLinks,
        ...(account?.role === "advisor" || account?.clubHead ? hallLinks : []),
        ...(account?.role === "advisor" ? [["/events", "Events"] as const] : []),
      ];

  return (
    <nav
      aria-label={staff ? "Room management" : "Room booking"}
      className="mb-4 border-b border-line"
    >
      <ul className="flex flex-wrap gap-x-2">
        {links.map(([to, label]) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to !== "/events"}
              className="inline-flex min-h-11 items-center border-b-2 border-transparent px-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-wash hover:text-ink aria-[current=page]:border-accent aria-[current=page]:bg-wash aria-[current=page]:text-secondary motion-reduce:transition-none sm:px-3"
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
