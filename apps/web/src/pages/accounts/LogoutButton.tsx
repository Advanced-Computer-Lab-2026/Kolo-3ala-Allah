import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";
import { forgetRecentStudents } from "../../shared/recent-students";

export function LogoutButton() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function logout() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { response } = await apiClient.POST("/api/auth/sign-out", { body: {} });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      await cache.cancelQueries();
      cache.clear();
      forgetRecentStudents();
      cache.setQueryData(["account"], null);
      navigate("/login", { replace: true });
      notify.success("You have been signed out.");
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Could not sign out. Please try again.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <button
      className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-muted transition-[color,background-color,transform] duration-150 ease-out hover:bg-wash hover:text-ink active:scale-[0.97] active:duration-75 disabled:cursor-wait disabled:opacity-60"
      type="button"
      disabled={busy}
      onClick={logout}
    >
      <svg
        className="shrink-0"
        viewBox="0 0 20 20"
        width="18"
        height="18"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 3H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M8 10h9m-3-3 3 3-3 3" />
      </svg>
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
