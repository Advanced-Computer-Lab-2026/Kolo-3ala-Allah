import type { TimeRange } from "../../infrastructure/cairo-time.js";
/** Half-open interval subtraction; overlapping blocks are handled together. */
export function freeRoomIntervals(
  open: readonly TimeRange[],
  occupied: readonly TimeRange[],
  durationMinutes: number,
): TimeRange[] {
  const merge = (ranges: readonly TimeRange[]) => {
    const result: TimeRange[] = [];
    for (const range of [...ranges].sort(
      (left, right) => left.startsAt.getTime() - right.startsAt.getTime(),
    )) {
      const previous = result.at(-1);
      if (previous && range.startsAt <= previous.endsAt)
        previous.endsAt = new Date(Math.max(previous.endsAt.getTime(), range.endsAt.getTime()));
      else result.push({ startsAt: new Date(range.startsAt), endsAt: new Date(range.endsAt) });
    }
    return result;
  };
  const blocked = merge(occupied);
  const free: TimeRange[] = [];
  for (const opening of merge(open)) {
    let start = opening.startsAt.getTime();
    const end = opening.endsAt.getTime();
    for (const block of blocked) {
      if (block.endsAt.getTime() <= start) continue;
      if (block.startsAt.getTime() >= end) break;
      if (block.startsAt.getTime() > start)
        free.push({ startsAt: new Date(start), endsAt: new Date(block.startsAt) });
      start = Math.max(start, block.endsAt.getTime());
      if (start >= end) break;
    }
    if (start < end) free.push({ startsAt: new Date(start), endsAt: new Date(end) });
  }
  return free.filter(
    (range) => range.endsAt.getTime() - range.startsAt.getTime() >= durationMinutes * 60000,
  );
}
