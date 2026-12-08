import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../../accounts/session";
import { QueryState } from "../../../shared/ui/QueryState";

export function StudentRoomsOnly({ children }: { children: ReactNode }) {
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
  if (!["normal-student", "advising-student", "advisor"].includes(account.data.role))
    return <Navigate to="/" replace />;
  return children;
}
