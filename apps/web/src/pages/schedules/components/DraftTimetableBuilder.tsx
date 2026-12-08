import { useId, useState } from "react";
import type { CalendarSession } from "../../../shared/api/schedules";
import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import { PanelBody, PanelFooter, PanelHeader, PanelSection } from "../../../shared/ui/SidePanel";
import { glassButton, primaryButton } from "../../../shared/ui/styles";
import { calendarDays } from "../calendar";
import { useApplyTimetableBuilder, useTimetableBuilderPreview } from "../queries";

function sessionDetails(session: CalendarSession) {
  return `${session.startTime}–${session.endTime} · Group ${session.groupNumber} · ${session.room}`;
}

function sessionDay(session: CalendarSession) {
  return calendarDays.find(({ day }) => day === session.day)?.name;
}

export function DraftTimetableBuilder({
  studentId,
  revision,
  disabled,
}: {
  studentId: string;
  revision: number;
  disabled: boolean;
}) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(false);
  const preview = useTimetableBuilderPreview(studentId, revision, open);
  const apply = useApplyTimetableBuilder(studentId);
  const result = preview.data;
  const ready = result?.status === "ready" ? result : null;
  const stale = ready !== null && ready.apply.expectedRevision !== revision;

  function refreshPreview() {
    apply.reset();
    void preview.refetch();
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={primaryButton}
          disabled={disabled}
          onClick={() => {
            apply.reset();
            setApplied(false);
            setOpen(true);
          }}
        >
          Build timetable
        </button>
        {applied && (
          <p className="text-sm text-ink" role="status">
            Timetable applied. Review the updated draft before releasing it.
          </p>
        )}
        {disabled && <p className="text-sm text-muted">The advising deadline has passed.</p>}
      </div>
      {open && (
        <Dialog
          labelledBy={titleId}
          placement="drawer"
          onClose={() => setOpen(false)}
          dismissible={!apply.isPending}
        >
          <PanelHeader
            titleId={titleId}
            title="Timetable preview"
            closeLabel="Close timetable preview"
          />
          <PanelBody>
            {preview.isFetching && (
              <p className="py-5 text-sm text-muted" role="status">
                Checking groups and available seats…
              </p>
            )}
            {preview.isError && (
              <p className="py-5 text-sm text-red-800" role="alert">
                {preview.error.message}
              </p>
            )}
            {apply.isError && (
              <p
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
                role="alert"
              >
                {apply.error.message} Refresh the preview before trying again.
              </p>
            )}
            {stale && (
              <p className="mt-4 text-sm text-red-800" role="alert">
                The draft changed. Refresh this preview to continue.
              </p>
            )}
            {!preview.isFetching && !preview.isError && result && result.status !== "ready" && (
              <PanelSection
                title={
                  result.status === "search-limited"
                    ? "Search limit reached"
                    : "Timetable could not be completed"
                }
              >
                <ul className="list-disc space-y-2 pl-5 text-sm text-ink">
                  {result.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              </PanelSection>
            )}
            {!preview.isFetching && !preview.isError && ready && (
              <>
                {ready.searchLimited && (
                  <p className="mt-4 text-sm text-muted">
                    A valid timetable was found before the search limit. Other options may match
                    more preferences.
                  </p>
                )}
                {ready.movedSessions.length > 0 && (
                  <PanelSection title="Existing sessions that will move">
                    <ul className="divide-y divide-line border-y border-line text-sm">
                      {ready.movedSessions.map((session) => {
                        const replacement = ready.sessions.find(
                          (candidate) =>
                            candidate.courseCode === session.courseCode &&
                            candidate.component === session.component &&
                            candidate.sessionNumber === session.sessionNumber,
                        );
                        return (
                          <li key={session.id} className="py-2">
                            <strong className="font-semibold">
                              {session.courseCode} {session.component}
                            </strong>
                            <p className="text-muted wrap-anywhere">
                              Current time · {sessionDay(session)} · {sessionDetails(session)}
                            </p>
                            {replacement && (
                              <p className="text-ink wrap-anywhere">
                                Proposed time · {sessionDay(replacement)} ·{" "}
                                {sessionDetails(replacement)}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </PanelSection>
                )}
                <PanelSection
                  title="Proposed weekly timetable"
                  description="Times are shown in Cairo time."
                >
                  {ready.sessions.length === 0 && (
                    <p className="text-sm text-muted">
                      The selected courses have no weekly meetings.
                    </p>
                  )}
                  {calendarDays.map(({ day, name }) => {
                    const sessions = ready.sessions.filter((session) => session.day === day);
                    return (
                      sessions.length > 0 && (
                        <div
                          key={day}
                          className="grid gap-2 border-t border-line py-3 first:border-t-0 min-[450px]:grid-cols-[7rem_minmax(0,1fr)]"
                        >
                          <h4 className="text-sm font-semibold">{name}</h4>
                          <ul className="min-w-0 space-y-2 text-sm">
                            {sessions.map((session) => (
                              <li key={session.id}>
                                <p className="font-medium wrap-anywhere">
                                  {session.courseCode} · {session.courseName} · {session.component}
                                </p>
                                <p className="text-muted wrap-anywhere">
                                  {sessionDetails(session)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                    );
                  })}
                </PanelSection>
                {ready.preferences.length > 0 && (
                  <PanelSection title="Student preferences">
                    <ul className="space-y-1 text-sm">
                      {ready.preferences.map(({ label, met }, index) => (
                        <li key={`${index}:${label}`} className="wrap-anywhere">
                          {label} · <strong className="font-medium">{met ? "Met" : "Unmet"}</strong>
                        </li>
                      ))}
                    </ul>
                  </PanelSection>
                )}
              </>
            )}
          </PanelBody>
          <PanelFooter>
            <DialogClose className={glassButton} disabled={apply.isPending}>
              Close
            </DialogClose>
            {(preview.isError ||
              apply.isError ||
              stale ||
              (result && result.status !== "ready")) && (
              <button
                type="button"
                className={glassButton}
                disabled={preview.isFetching}
                onClick={refreshPreview}
              >
                Refresh preview
              </button>
            )}
            {ready && (
              <button
                type="button"
                className={primaryButton}
                disabled={
                  apply.isPending || preview.isFetching || preview.isError || apply.isError || stale
                }
                onClick={() =>
                  apply.mutate(ready.apply, {
                    onSuccess: () => {
                      setApplied(true);
                      setOpen(false);
                    },
                  })
                }
              >
                {apply.isPending ? "Applying timetable…" : "Apply timetable"}
              </button>
            )}
          </PanelFooter>
        </Dialog>
      )}
    </>
  );
}
