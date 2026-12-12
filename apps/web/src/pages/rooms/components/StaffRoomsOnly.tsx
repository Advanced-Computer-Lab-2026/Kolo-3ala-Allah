import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../../accounts/session";
import { QueryState } from "../../../shared/ui/QueryState";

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
