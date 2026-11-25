import { useEffect, useRef, useState } from "react";

/**
 * Counts a figure up from zero the first time it renders, then eases between values
 * when it changes. Renders the final value straight away in tests and when the user
 * prefers reduced motion. Use for headline figures (balances, totals, counts) only.
 */
export function CountUp({
  value,
  format = (current) => Math.round(current).toLocaleString("en-US"),
  duration = 700,
}: {
  value: number;
  format?: (current: number) => string;
  duration?: number;
}) {
  const still =
    import.meta.env.MODE === "test" ||
    typeof window === "undefined" ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(still ? value : 0);
  useEffect(() => {
    if (still) return;
    const start = performance.now();
    const origin = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / duration);
      const current = origin + (value - origin) * (1 - Math.pow(1 - progress, 4));
      from.current = current;
      setShown(current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration, still]);
  return <span className="tabular-nums">{format(still ? value : shown)}</span>;
}
