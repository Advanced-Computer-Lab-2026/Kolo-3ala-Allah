import { useId } from "react";
import { useRoomChoices, useStaffRoom } from "../staff-queries";
import { detailLabel, fieldInput, glassButton } from "../../../shared/ui/styles";

export function StaffRoomPicker({
  value,
  onChange,
  label = "Room",
  allOption = "All rooms",
  activeOnly = false,
  disabled = false,
  required = false,
}: {
  value: string;
  onChange: (id: string) => void;
  label?: string;
  allOption?: string;
  activeOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
}) {
  const id = useId(),
    query = useRoomChoices(activeOnly ? "active" : "all"),
    selected = useStaffRoom(value || null);
  const rooms = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={detailLabel}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldInput}
        disabled={disabled || query.isPending}
        required={required}
        aria-describedby={query.isError ? `${id}-error` : undefined}
      >
        <option value="">{query.isPending ? "Loading rooms…" : allOption}</option>
        {value && !rooms.some((room) => room.id === value) && (
          <option value={value}>
            {selected.data
              ? `${selected.data.code}${selected.data.active ? "" : " (archived)"}`
              : "Selected room details unavailable"}
          </option>
        )}
        {rooms.map((room) => (
          <option key={room.id} value={room.id}>
            {room.code} · {room.building}
            {room.active ? "" : " (archived)"}
          </option>
        ))}
      </select>
      {query.isError && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-800">
          Could not load room choices.{" "}
          <button type="button" className="min-h-11 underline" onClick={() => void query.refetch()}>
            Retry room choices
          </button>
        </p>
      )}
      {query.hasNextPage && (
        <button
          type="button"
          className={`${glassButton} mt-2`}
          disabled={disabled || query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Loading more rooms…" : "Load more room choices"}
        </button>
      )}
    </div>
  );
}
