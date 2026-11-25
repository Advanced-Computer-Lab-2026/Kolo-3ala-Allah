import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router";

/**
 * Click handler for links between sign-in and password reset. Where the browser
 * supports view transitions, the outgoing form slides out while the new one slides
 * in from the direction of travel; otherwise the link navigates normally.
 */
export function useAuthTransition(to: string, direction: "forward" | "back") {
  const navigate = useNavigate();
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    event.preventDefault();
    const root = document.documentElement;
    root.dataset.authTransition = direction;
    const transition = document.startViewTransition(() => flushSync(() => navigate(to)));
    void transition.finished.finally(() => {
      delete root.dataset.authTransition;
    });
  };
}
