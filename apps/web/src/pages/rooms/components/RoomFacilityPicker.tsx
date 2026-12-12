import { useId, useRef, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getRoomFacilities } from "../../../shared/api/room-facilities";
import { detailLabel, fieldInput, glassButton } from "../../../shared/ui/styles";

export function RoomFacilityPicker({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["rooms", "facilities"],
    queryFn: ({ signal }) => getRoomFacilities(signal),
    staleTime: 30_000,
    retry: false,
  });
  const options = [
    ...new Map(
      [...(query.data?.options ?? []), ...value].map((option) => [
        option.trim().toLowerCase(),
        option,
      ]),
    ).values(),
  ];
  const selected = new Set(value.map((option) => option.trim().toLowerCase()));
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <div
      ref={root}
      className="relative min-w-0"
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <label htmlFor={id} className={detailLabel}>
        {label}
      </label>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-choices`}
        disabled={disabled || query.isPending || (!query.data && query.isError)}
        onClick={() => setOpen((current) => !current)}
        className={`${fieldInput} flex min-h-11 w-full items-center justify-between gap-3 text-left`}
      >
        <span className="min-w-0 break-words">
          {value.length
            ? value.join(" · ")
            : query.isPending
              ? "Loading facilities…"
              : "Choose facilities"}
        </span>
        <span aria-hidden="true" className="shrink-0 text-sm">
          {open ? "−" : "+"}
        </span>
      </button>
      {query.isError && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm" role="alert">
          <span>Could not load facility choices. Your selections are preserved.</span>
          <button
            type="button"
            className={glassButton}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Retry facilities
          </button>
        </div>
      )}
      {open && !disabled && (
        <div
          id={`${id}-choices`}
          className="absolute z-20 mt-1 w-full min-w-0 rounded-lg border border-line bg-white p-2 shadow-lg"
        >
          <fieldset aria-label={label} className="max-h-60 overflow-y-auto overscroll-contain">
            {options.map((option) => {
              const key = option.trim().toLowerCase(),
                checked = selected.has(key);
              return (
                <label
                  key={key}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-base hover:bg-wash"
                >
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-accent"
                    checked={checked}
                    disabled={!checked && value.length >= 30}
                    onChange={() =>
                      onChange(
                        checked
                          ? value.filter((item) => item.trim().toLowerCase() !== key)
                          : [...value, option],
                      )
                    }
                  />
                  <span className="min-w-0 break-words">{option}</span>
                </label>
              );
            })}
          </fieldset>
          <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-line pt-2">
            <button
              type="button"
              className={glassButton}
              disabled={!value.length}
              onClick={() => onChange([])}
            >
              Clear selections
            </button>
            <button type="button" className={glassButton} onClick={close}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
