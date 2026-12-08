import type { ReactNode } from "react";
import { NavLink, Navigate } from "react-router";
import { useAccount } from "../../accounts/session";
import { QueryState } from "../../../shared/ui/QueryState";
import { glassButton } from "../../../shared/ui/styles";

export function StaffRoomsOnly({ children }: { children: ReactNode }) {
  const account = useAccount();
  if (account.isPending || account.isError)
    return (
      <QueryState
        pending={account.isPending}
        error={account.isError}
        retry={() => account.refetch()}
      />
    );
  if (!account.data) return <Navigate to="/login" replace />;
  if (!["administrator", "coordinator"].includes(account.data.role))
    return <Navigate to="/" replace />;
  return children;
}
export function StaffRoomNavigation() {
  return (
    <nav aria-label="Room management" className="mb-6 flex flex-wrap gap-2">
      {[
        ["/room-management", "Rooms"],
        ["/room-management/reservations", "Reservations"],
        ["/room-management/closures", "Closures"],
        ["/room-management/policy", "Booking limits"],
      ].map(([to, label]) => (
        <NavLink
          key={to}
          to={to!}
          end
          className={`${glassButton} aria-[current=page]:border-accent aria-[current=page]:bg-wash aria-[current=page]:text-secondary`}
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
