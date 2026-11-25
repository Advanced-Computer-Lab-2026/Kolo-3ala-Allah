import { useEffect, useRef } from "react";
import { useCairoClock } from "../../../shared/ui/useCairoClock";

const center = 280;
const face = 100;

type Ring = {
  radius: number;
  /** Seconds per turn; outer rings move slower, like planets. */
  period: number;
  /** Starting angle of the label chip; a small dot sits opposite it. */
  angle: number;
  label: string;
  dot: string;
  depth: number;
};

// Evenly spaced rings in one line style, one session type on each.
const rings: Ring[] = [
  { radius: 238, period: 140, angle: 20, label: "Lab", dot: "fill-amber-600", depth: 6 },
  { radius: 192, period: 95, angle: 320, label: "Tutorial", dot: "fill-slate-500", depth: 10 },
  { radius: 146, period: 60, angle: 45, label: "Lecture", dot: "fill-accent", depth: 14 },
];

function spin(period: number, reverse = false) {
  return {
    animationDuration: `${period}s`,
    animationDirection: reverse ? "reverse" : "normal",
  } as const;
}

function point(radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: center + radius * Math.cos(radians), y: center + radius * Math.sin(radians) };
}

function Chip({ x, y, label, dot }: { x: number; y: number; label: string; dot: string }) {
  const width = label.length * 6.3 + 30;
  return (
    <g transform={`translate(${x - width / 2} ${y - 12})`}>
      <rect width={width} height="24" rx="12" className="fill-white stroke-line" />
      <circle cx="12" cy="12" r="3" className={dot} />
      <text x="20.5" y="16" className="fill-ink text-[11px] font-medium">
        {label}
      </text>
    </g>
  );
}

/**
 * A live Cairo clock with the university's workflows in orbit around it. The rings
 * drift with the pointer for a little depth. Decorative only.
 */
export function TimeOrbit() {
  const root = useRef<HTMLDivElement>(null);
  const seconds = useCairoClock();
  const time = new Date(seconds * 1000);
  const hours = time.getUTCHours();
  const minutes = time.getUTCMinutes();

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    if (!window.matchMedia?.("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = (event.clientX / window.innerWidth) * 2 - 1;
        const y = (event.clientY / window.innerHeight) * 2 - 1;
        element.style.setProperty("--px", x.toFixed(3));
        element.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const parallax = (depth: number) => ({
    transform: `translate(calc(var(--px, 0) * ${depth}px), calc(var(--py, 0) * ${depth}px))`,
  });

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none select-none">
      <svg viewBox="0 0 560 560" className="size-full overflow-visible font-chronos">
        {rings.map((ring, index) => (
          <g
            key={ring.radius}
            style={parallax(ring.depth)}
            className="transition-transform duration-700 ease-out"
          >
            <g
              className="motion-safe:animate-fade-in"
              style={{ animationDelay: `${250 + (rings.length - index) * 120}ms` }}
            >
              <g
                className="[transform-origin:280px_280px] motion-safe:animate-orbit"
                style={spin(ring.period)}
              >
                <circle
                  cx={center}
                  cy={center}
                  r={ring.radius}
                  fill="none"
                  strokeWidth="1"
                  className="stroke-line"
                />
                <circle
                  cx={point(ring.radius, ring.angle + 180).x}
                  cy={point(ring.radius, ring.angle + 180).y}
                  r="3"
                  className="fill-ink/25"
                />
                <g
                  className="[transform-box:fill-box] [transform-origin:center] motion-safe:animate-orbit"
                  style={spin(ring.period, true)}
                >
                  <Chip {...point(ring.radius, ring.angle)} label={ring.label} dot={ring.dot} />
                </g>
              </g>
            </g>
          </g>
        ))}
        <g style={parallax(21)} className="transition-transform duration-700 ease-out">
          <g className="motion-safe:animate-fade-in" style={{ animationDelay: "120ms" }}>
            <circle cx={center} cy={center} r={face} className="fill-white stroke-line" />
            {Array.from({ length: 12 }, (_, index) => {
              const outer = point(face - 13, index * 30);
              const inner = point(index % 3 === 0 ? face - 27 : face - 20, index * 30);
              return (
                <line
                  key={index}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  strokeLinecap="round"
                  strokeWidth={index % 3 === 0 ? 2.5 : 1.5}
                  className={index % 3 === 0 ? "stroke-ink/60" : "stroke-ink/25"}
                />
              );
            })}
            <line
              x1={center}
              y1={center}
              x2={center}
              y2={center - 44}
              strokeWidth="5"
              strokeLinecap="round"
              className="stroke-ink [transform-origin:280px_280px] transition-transform duration-500 ease-out"
              style={{ transform: `rotate(${seconds / 120}deg)` }}
            />
            <line
              x1={center}
              y1={center}
              x2={center}
              y2={center - 68}
              strokeWidth="3.25"
              strokeLinecap="round"
              className="stroke-ink [transform-origin:280px_280px] transition-transform duration-500 ease-out"
              style={{ transform: `rotate(${seconds / 10}deg)` }}
            />
            <g
              className="[transform-origin:280px_280px] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ transform: `rotate(${seconds * 6}deg)` }}
            >
              <line
                x1={center}
                y1={center + 16}
                x2={center}
                y2={center - 78}
                strokeWidth="1.75"
                strokeLinecap="round"
                className="stroke-accent"
              />
              <circle cx={center} cy={center - 78} r="3.25" className="fill-accent" />
            </g>
            <circle cx={center} cy={center} r="6" className="fill-ink" />
            <circle cx={center} cy={center} r="2.25" className="fill-white" />
            <text
              x={center + 24}
              y={center + 36}
              className="fill-muted text-[9px] font-semibold tracking-[0.18em]"
            >
              CAIRO
            </text>
            <text
              x={center + 24}
              y={center + 56}
              className="fill-ink text-[18px] font-semibold tabular-nums"
            >
              {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}

/** The accent rule above the login copy, inching back and forth along its line. */
export function SwingDash() {
  return (
    <div
      aria-hidden="true"
      className="mb-6 w-24 origin-left motion-safe:animate-draw-x motion-safe:[animation-delay:250ms]"
    >
      <div className="h-[3px] rounded-full bg-accent [clip-path:inset(0_68%_0_0_round_9999px)] motion-safe:animate-inchworm motion-safe:[animation-delay:900ms]" />
    </div>
  );
}
