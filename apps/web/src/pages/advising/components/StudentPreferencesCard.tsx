import { useStudentSchedulingPreferences } from "../preferences-queries";
import { weekdayNames } from "../preferences-form";
import type { Preference, PreferencesView } from "../preferences-queries";
import { glassButton, glassPanel } from "../../../shared/ui/styles";
import { formatInstant, humanize } from "../../../shared/ui/labels";
import { Icon } from "../../../shared/ui/Icon";
import { QueryState } from "../../../shared/ui/QueryState";

export type StudentPreferencesCardProps = {
  studentId: string;
  className?: string;
  embedded?: boolean;
  compact?: boolean;
};

type PreferencePresentation = {
  kindLabel: string;
  title: string;
  subtitle?: string;
};

function preferencePresentation(
  preference: Preference,
  groups: PreferencesView["groups"],
): PreferencePresentation {
  switch (preference.kind) {
    case "day-off": {
      const dayName =
        preference.day != null
          ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
          : "Unknown";
      return {
        kindLabel: "Day Off",
        title: `Desired Day Off: ${dayName}`,
        subtitle: "Student requests no teaching sessions on this day.",
      };
    }
    case "day": {
      const dayName =
        preference.day != null
          ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
          : "Unknown";
      const preferred = preference.direction === "preferred";
      return {
        kindLabel: preferred ? "Preferred Day" : "Avoided Day",
        title: `${preferred ? "Prefer" : "Avoid"} ${dayName}`,
      };
    }
    case "time": {
      const preferred = preference.direction === "preferred";
      const dayScope =
        preference.day != null
          ? (weekdayNames[preference.day] ?? `Day ${preference.day}`)
          : "Every day";
      return {
        kindLabel: preferred ? "Preferred Time" : "Avoided Time",
        title: `${preferred ? "Prefer" : "Avoid"} ${preference.startTime} – ${preference.endTime}`,
        subtitle: `Scope: ${dayScope} (Cairo time)`,
      };
    }
    case "group": {
      const match = groups.find(
        (group) =>
          group.offeringId === preference.offeringId &&
          group.component === preference.component &&
          group.groupNumber === preference.groupNumber,
      );
      return {
        kindLabel: "Preferred Group",
        title: `${match?.courseCode ?? "Offering"} · ${humanize(preference.component)} Group ${preference.groupNumber}`,
        subtitle: "Requested specific section/group.",
      };
    }
    default: {
      const exhaustive: never = preference;
      return exhaustive;
    }
  }
}

function PreferenceRow({
  preference,
  priority,
  groups,
}: {
  preference: Preference;
  priority: number;
  groups: PreferencesView["groups"];
}) {
  const presentation = preferencePresentation(preference, groups);

  return (
    <li className="flex items-start gap-3 border-b border-line py-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-wash text-xs font-semibold text-secondary">
          #{priority}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">{presentation.title}</span>
            <span className="text-xs font-medium text-muted">{presentation.kindLabel}</span>
          </div>
          {presentation.subtitle && (
            <p className="mt-0.5 text-sm text-muted">{presentation.subtitle}</p>
          )}
        </div>
      </div>
    </li>
  );
}

export function StudentPreferencesCard({
  studentId,
  className = "",
  embedded = false,
  compact = false,
}: StudentPreferencesCardProps) {
  const preferencesQuery = useStudentSchedulingPreferences(studentId);
  const data = preferencesQuery.data;
  const hasSubmission = Boolean(data && (data.revision > 0 || data.updatedAt));
  const inline = embedded || compact;

  return (
    <section
      aria-label="Student scheduling preferences"
      className={`${compact ? "px-3 py-2.5 sm:px-4" : embedded ? "border-t border-line py-5" : `${glassPanel} p-5 sm:p-6`} ${className}`}
    >
      <div
        className={`flex flex-wrap items-start gap-x-4 gap-y-2 ${compact ? "" : "justify-between"} ${inline ? "" : "border-b border-line pb-4"}`}
      >
        <div className="min-w-0">
          <h2
            className={
              inline
                ? "text-sm font-semibold text-ink"
                : "text-lg font-bold tracking-tight text-ink"
            }
          >
            Submitted Scheduling Preferences
          </h2>
          {!compact && (
            <p className="mt-0.5 text-sm text-muted">
              Advisory preferences submitted by the student for the current advising term.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              {!compact && (
                <span className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-secondary">
                  {data.academicTerm.name}
                </span>
              )}
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-muted tabular-nums">
                {data.updatedAt
                  ? `Last updated ${formatInstant(data.updatedAt)}`
                  : hasSubmission
                    ? "Submission recorded"
                    : "No submissions"}
              </span>
            </>
          )}
          {data && (
            <button
              type="button"
              className={glassButton}
              disabled={preferencesQuery.isFetching}
              onClick={() => void preferencesQuery.refetch()}
            >
              {preferencesQuery.isFetching ? "Refreshing…" : "Refresh preferences"}
            </button>
          )}
        </div>
      </div>

      <QueryState
        pending={preferencesQuery.isPending}
        error={preferencesQuery.isError}
        retry={() => preferencesQuery.refetch()}
      />

      {data === null && (
        <p className="mt-2 text-sm text-muted">
          No current advising term is set for this student, so there are no preferences to show.
        </p>
      )}

      {data && (
        <div className={compact ? "mt-2 space-y-2" : "mt-4 space-y-4"}>
          <div
            className={
              inline
                ? "border-l-2 border-accent/40 pl-3 text-sm text-muted"
                : "rounded-lg border border-line bg-surface p-3 text-sm text-ink"
            }
          >
            <span className="font-semibold">Academic Policy Notice:</span> The Advisor or
            Coordinator may satisfy submitted preferences when feasible but must preserve all
            academic and scheduling rules (including mandatory courses, prerequisites, capacity
            limits, and timetable clashes).
          </div>

          {data.preferences.length === 0 ? (
            <div
              data-testid="preferences-empty-state"
              className={compact ? "" : "rounded-xl border border-line bg-surface p-5 text-center"}
            >
              {!compact && (
                <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-lg bg-wash text-muted">
                  <Icon name="calendar" />
                </div>
              )}
              <h3 className="text-sm font-semibold text-ink">
                {hasSubmission
                  ? "No ranked preferences submitted"
                  : "No scheduling preferences submitted"}
              </h3>
              <p
                className={
                  compact ? "text-sm text-muted" : "mx-auto mt-1 max-w-md text-sm text-muted"
                }
              >
                {hasSubmission
                  ? "This student submitted no ranked preferences. Their note is shown below; preferences are optional and their absence does not block schedule creation or updates."
                  : "This student has not submitted any scheduling preferences for this term. Preferences are optional and their absence does not block schedule creation or updates. A student who submitted no preferences may still receive a schedule."}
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

              <ol className="border-t border-line" data-testid="preferences-list">
                {data.preferences.map((preference, index) => (
                  <PreferenceRow
                    key={index}
                    preference={preference}
                    priority={index + 1}
                    groups={data.groups}
                  />
                ))}
              </ol>
            </div>
          )}

          {(!compact || data.note.trim()) && (
            <div className={compact ? "border-t border-line pt-2" : "border-t border-line pt-4"}>
              <h4 className="mb-1 text-sm font-semibold text-ink">Student Note</h4>
              {data.note.trim() ? (
                <p
                  data-testid="student-preference-note"
                  className="text-sm text-ink whitespace-pre-wrap"
                >
                  “{data.note}”
                </p>
              ) : (
                <p className="text-sm text-muted">
                  No supplementary preference note submitted by the student.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
