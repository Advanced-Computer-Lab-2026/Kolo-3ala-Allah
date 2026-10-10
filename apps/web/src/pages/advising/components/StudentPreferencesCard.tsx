import { useStudentSchedulingPreferences } from "../preferences-queries";
import { weekdayNames } from "../preferences-form";
import { glassPanel } from "../../../shared/ui/styles";
import { formatInstant, humanize } from "../../../shared/ui/labels";
import { Icon } from "../../../shared/ui/Icon";
import { QueryState } from "../../../shared/ui/QueryState";

export type StudentPreferencesCardProps = {
  studentId: string;
  className?: string;
};

export function StudentPreferencesCard({ studentId, className = "" }: StudentPreferencesCardProps) {
  const preferencesQuery = useStudentSchedulingPreferences(studentId);
  const data = preferencesQuery.data;

  return (
    <section
      aria-label="Student scheduling preferences"
      className={`${glassPanel} p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/5 pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="size-2 rounded-full bg-accent animate-pulse" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#62666f]">
              Advising Schedule Preferences
            </span>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            Submitted Scheduling Preferences
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Advisory preferences submitted by the student for the current advising term.
          </p>
        </div>

        {data && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/80 border border-white px-2.5 py-1 text-[11px] font-semibold text-secondary">
              {data.academicTerm.name}
            </span>
            <span className="rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-muted">
              {data.updatedAt ? `Last updated ${formatInstant(data.updatedAt)}` : "No submissions"}
            </span>
          </div>
        )}
      </div>

      <QueryState
        pending={preferencesQuery.isPending}
        error={preferencesQuery.isError}
        retry={() => preferencesQuery.refetch()}
      />

      {data && (
        <div className="mt-4 space-y-4">
          {/* Advisory Notice */}
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950">
            <span className="font-semibold">Academic Policy Notice:</span> The Advisor or
            Coordinator may satisfy submitted preferences when feasible but must preserve all
            academic and scheduling rules (including mandatory courses, prerequisites, capacity
            limits, and timetable clashes).
          </div>

          {/* Empty State vs. Ranked List */}
          {data.preferences.length === 0 ? (
            <div
              data-testid="preferences-empty-state"
              className="rounded-2xl border border-dashed border-black/10 bg-white/40 p-5 text-center backdrop-blur-sm"
            >
              <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-xl bg-black/5 text-muted">
                <Icon name="calendar" />
              </div>
              <h3 className="text-xs font-bold text-ink">No scheduling preferences submitted</h3>
              <p className="mt-1 text-xs text-muted max-w-md mx-auto">
                This student has not submitted any scheduling preferences for this term. Preferences
                are optional and their absence does not block schedule creation or updates. A
                student who submitted no preferences may still receive a schedule.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-muted">
                <span>Ranked Priorities (Highest first)</span>
                <span>
                  {data.preferences.length}{" "}
                  {data.preferences.length === 1 ? "preference" : "preferences"}
                </span>
              </div>

              <ol className="space-y-2.5" data-testid="preferences-list">
                {data.preferences.map((preference, index) => {
                  let kindLabel = "Preference";
                  let title = "";
                  let subtitle: string | undefined;
                  let badgeClass = "bg-neutral-100 text-neutral-800 border-neutral-200";

                  if (preference.kind === "day-off") {
                    const dayName =
                      preference.day != null
                        ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
                        : "Unknown";
                    kindLabel = "Day Off";
                    title = `Desired Day Off: ${dayName}`;
                    subtitle = "Student requests no teaching sessions on this day.";
                    badgeClass = "bg-blue-100 text-blue-900 border-blue-200";
                  } else if (preference.kind === "day") {
                    const dayName =
                      preference.day != null
                        ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
                        : "Unknown";
                    const isPref = preference.direction === "preferred";
                    kindLabel = isPref ? "Preferred Day" : "Avoided Day";
                    title = `${isPref ? "Prefer" : "Avoid"} ${dayName}`;
                    badgeClass = isPref
                      ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                      : "bg-rose-100 text-rose-900 border-rose-200";
                  } else if (preference.kind === "time") {
                    const isPref = preference.direction === "preferred";
                    const dayScope =
                      preference.day != null
                        ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
                        : "Every day";
                    kindLabel = isPref ? "Preferred Time" : "Avoided Time";
                    title = `${isPref ? "Prefer" : "Avoid"} ${preference.startTime} – ${preference.endTime}`;
                    subtitle = `Scope: ${dayScope} (Cairo time)`;
                    badgeClass = isPref
                      ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                      : "bg-rose-100 text-rose-900 border-rose-200";
                  } else if (preference.kind === "group") {
                    const match = data.groups.find(
                      (g) =>
                        g.offeringId === preference.offeringId &&
                        g.component === preference.component &&
                        g.groupNumber === preference.groupNumber,
                    );
                    const courseCode = match ? match.courseCode : "Offering";
                    kindLabel = "Preferred Group";
                    title = `${courseCode} · ${humanize(preference.component)} Group ${preference.groupNumber}`;
                    subtitle = "Requested specific section/group.";
                    badgeClass = "bg-indigo-100 text-indigo-900 border-indigo-200";
                  }

                  return (
                    <li
                      key={index}
                      className="flex items-start justify-between gap-3 rounded-xl border border-white/90 bg-white/70 p-3 shadow-2xs backdrop-blur-sm"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-black text-white text-[11px] font-bold">
                          #{index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-ink">{title}</span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeClass}`}
                            >
                              {kindLabel}
                            </span>
                          </div>
                          {subtitle && <p className="mt-0.5 text-[11px] text-muted">{subtitle}</p>}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#62666f]">
                        Priority {index + 1}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Student Note */}
          <div className="rounded-xl border border-white/80 bg-white/60 p-3.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#62666f] mb-1">
              Student Note
            </h4>
            {data.note.trim() ? (
              <p
                data-testid="student-preference-note"
                className="text-xs text-ink italic whitespace-pre-wrap rounded-lg bg-white/70 p-2.5 border border-black/5"
              >
                “{data.note}”
              </p>
            ) : (
              <p className="text-xs text-muted italic">
                No supplementary preference note submitted by the student.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
