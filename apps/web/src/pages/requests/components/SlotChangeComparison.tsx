import { QueryState } from "../../../shared/ui/QueryState";
import { Icon } from "../../../shared/ui/Icon";
import { badge, glassButton, spinner } from "../../../shared/ui/styles";
import { humanize, formatInstant } from "../../../shared/ui/labels";
import { useSlotChangeComparison, type SlotChangeComparison as Comparison } from "../queries";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function meetingTime(meeting: { day: number; startTime: string; endTime: string }) {
  return `${days[meeting.day]}, ${meeting.startTime}–${meeting.endTime}`;
}

function Meetings({ group }: { group: Comparison["current"] }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {group.meetings.map((meeting) => (
        <li key={meeting.slotId} className="flex min-w-0 items-start gap-2.5 text-sm">
          <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-secondary" />
          <div className="min-w-0">
            <p className="font-semibold text-ink tabular-nums">
              Session {meeting.sessionNumber} · {meetingTime(meeting)}
            </p>
            <p className="mt-0.5 break-words text-xs text-muted tabular-nums">
              {meeting.room} · {meeting.instructor ?? "Instructor not assigned"} ·{" "}
              {meeting.capacity.remainingCapacity} remaining ·{" "}
              {meeting.capacity.assignedStudentCount} assigned · {meeting.capacity.maximumCapacity}{" "}
              capacity
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SlotChangeComparison({ requestId }: { requestId: string }) {
  const query = useSlotChangeComparison(requestId);
  // A failed refresh must not leave an old successful comparison looking authoritative.
  const comparison = query.isError ? undefined : query.data;
  return (
    <section
      className="min-w-0 border-t border-line py-5"
      aria-label="Slot comparison"
      aria-busy={query.isFetching}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">Compare replacement groups</h3>
        <button
          type="button"
          className={glassButton}
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? (
            <>
              <span aria-hidden="true" className={spinner} />
              Refreshing…
            </>
          ) : (
            "Refresh comparison"
          )}
        </button>
      </div>
      <QueryState
        pending={query.isPending}
        error={query.isError}
        retry={() => query.refetch()}
        variant="compact"
        pendingMessage="Comparing slots…"
        errorMessage={query.error?.message ?? "Could not compare slots."}
      />
      {comparison && (
        <div className="space-y-5 motion-safe:animate-fade-in">
          <p className="text-xs text-muted tabular-nums">
            Read-only comparison · Seats are not reserved. Observed{" "}
            {formatInstant(comparison.observedAt)}.
          </p>
          <div className="rounded-lg border border-line bg-surface/70 p-4">
            <h4 className="text-sm font-semibold text-ink">
              Current {humanize(comparison.componentType).toLowerCase()} group{" "}
              {comparison.current.groupNumber}
            </h4>
            <p className="mt-1 text-sm text-muted tabular-nums">
              Remaining group seats: {comparison.current.remainingSeats}. Your existing assignment
              is already counted.
            </p>
            <Meetings group={comparison.current} />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-ink">Alternative groups</h4>
            {comparison.alternatives.length === 0 && (
              <p className="mt-2 text-sm text-muted">
                No complete alternative groups are available for this component.
              </p>
            )}
            <div className="mt-3 divide-y divide-line/70">
              {comparison.alternatives.map((group) => (
                <article
                  key={group.groupNumber}
                  className={`min-w-0 border-l-2 py-4 pl-3 first:pt-0 ${group.usable ? "border-accent/60" : "border-line"}`}
                  aria-label={`${humanize(comparison.componentType)} group ${group.groupNumber}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h5 className="text-sm font-semibold text-ink">
                      {humanize(comparison.componentType)} group {group.groupNumber}
                    </h5>
                    <p className={group.usable ? badge.success : badge.warning}>
                      <Icon name={group.usable ? "check" : "close"} className="size-3.5 shrink-0" />
                      {group.usable
                        ? "Available"
                        : `Unavailable — ${group.unavailableReasons.map((reason) => (reason === "full" ? "Full" : "Timetable clash")).join("; ")}`}
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    Remaining group seats: {group.remainingSeats}
                  </p>
                  <Meetings group={group} />
                  {group.hasClashes ? (
                    <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                      <p className="font-semibold">Timetable clashes</p>
                      <ul className="mt-2 list-disc space-y-2 pl-5 tabular-nums">
                        {group.clashes.map((clash, index) => (
                          <li
                            key={`${clash.candidateSlotId}:${clash.conflictingSession.id}:${index}`}
                          >
                            Session {clash.candidate.sessionNumber} ({meetingTime(clash.candidate)})
                            overlaps {clash.conflictingSession.courseCode}{" "}
                            {humanize(clash.conflictingSession.component).toLowerCase()} group{" "}
                            {clash.conflictingSession.groupNumber}, session{" "}
                            {clash.conflictingSession.sessionNumber} (
                            {meetingTime(clash.conflictingSession)}).
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted">Timetable clashes: None</p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
