import { useEffect, useState } from "react";

const cairoParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
});

/** Seconds on the Cairo wall clock since the epoch; always increasing, so hands never spin back. */
function cairoSeconds(now = Date.now()) {
  const part = (type: string) =>
    Number(cairoParts.formatToParts(now).find((entry) => entry.type === type)?.value ?? 0);
  return (
    Date.UTC(
      part("year"),
      part("month") - 1,
      part("day"),
      part("hour"),
      part("minute"),
      part("second"),
    ) / 1000
  );
}

/** Seconds on the Cairo wall clock, updated on each second boundary. */
export function useCairoClock() {
  const [seconds, setSeconds] = useState(() => cairoSeconds());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setSeconds(cairoSeconds());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    timer = setTimeout(tick, 1000 - (Date.now() % 1000));
    return () => clearTimeout(timer);
  }, []);
  return seconds;
}
