import { glassButton } from "../../../shared/ui/styles";

export function RoomPagination({
  offset,
  count,
  total,
  limit,
  pending,
  onPage,
}: {
  offset: number;
  count: number;
  total: number;
  limit: number;
  pending: boolean;
  onPage: (offset: number) => void;
}) {
  if (total <= limit && offset === 0) return null;
  return (
    <nav
      aria-label="Room result pages"
      className="mt-5 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm text-muted">
        {count ? `${offset + 1}–${offset + count} of ${total}` : "No records on this page"}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className={glassButton}
          disabled={pending || offset === 0}
          onClick={() => onPage(Math.max(0, offset - limit))}
        >
          Previous
        </button>
        <button
          type="button"
          className={glassButton}
          disabled={pending || offset + count >= total}
          onClick={() => onPage(offset + limit)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
