import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { apiClient } from "../../shared/api/client";
import { notify } from "../../shared/ui/messages";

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
      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/80 bg-white/70 px-4 py-2.5 font-chronos text-[13px] font-semibold text-[#46464b] shadow-[0_4px_16px_#191c1f0a] backdrop-blur-[24px] transition-colors duration-200 hover:enabled:bg-white/93 hover:enabled:text-ink focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-60 max-[650px]:px-2.5 max-[650px]:text-[11px]"
      type="button"
      disabled={busy}
      onClick={logout}
    >
      <svg
        className="max-[650px]:hidden"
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
