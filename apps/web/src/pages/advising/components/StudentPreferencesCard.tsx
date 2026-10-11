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
};

const preferenceBadgeClasses = {
  dayOff: "bg-blue-100 text-blue-900 border-blue-200",
  preferred: "bg-emerald-100 text-emerald-900 border-emerald-200",
  avoided: "bg-rose-100 text-rose-900 border-rose-200",
  group: "bg-indigo-100 text-indigo-900 border-indigo-200",
} as const;

type PreferencePresentation = {
  kindLabel: string;
  title: string;
  subtitle?: string;
  badgeClass: string;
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
        badgeClass: preferenceBadgeClasses.dayOff,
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
        badgeClass: preferred ? preferenceBadgeClasses.preferred : preferenceBadgeClasses.avoided,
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
        badgeClass: preferred ? preferenceBadgeClasses.preferred : preferenceBadgeClasses.avoided,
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
        badgeClass: preferenceBadgeClasses.group,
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
    <li className="flex items-start justify-between gap-3 rounded-xl border border-white/90 bg-white/70 p-3 shadow-2xs backdrop-blur-sm">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-black text-[11px] font-bold text-white">
          #{priority}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-ink">{presentation.title}</span>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${presentation.badgeClass}`}
            >
              {presentation.kindLabel}
            </span>
          </div>
          {presentation.subtitle && (
            <p className="mt-0.5 text-[11px] text-muted">{presentation.subtitle}</p>
          )}
        </div>
      </div>
      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#62666f]">
        Priority {priority}
      </span>
    </li>
  );
}

export function StudentPreferencesCard({ studentId, className = "" }: StudentPreferencesCardProps) {
  const preferencesQuery = useStudentSchedulingPreferences(studentId);
  const data = preferencesQuery.data;
  const hasSubmission = Boolean(data && (data.revision > 0 || data.updatedAt));

  return (
    <section
      aria-label="Student scheduling preferences"
      className={`${glassPanel} p-5 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/5 pb-4">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="size-2 animate-pulse rounded-full bg-accent" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#62666f]">
              Advising Schedule Preferences
            </span>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            Submitted Scheduling Preferences
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Advisory preferences submitted by the student for the current advising term.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              <span className="rounded-full border border-white bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-secondary">
                {data.academicTerm.name}
              </span>
              <span className="rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-medium text-muted">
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

      {data && (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950">
            <span className="font-semibold">Academic Policy Notice:</span> The Advisor or
            Coordinator may satisfy submitted preferences when feasible but must preserve all
            academic and scheduling rules (including mandatory courses, prerequisites, capacity
            limits, and timetable clashes).
          </div>

          {data.preferences.length === 0 ? (
            <div
              data-testid="preferences-empty-state"
              className="rounded-2xl border border-dashed border-black/10 bg-white/40 p-5 text-center backdrop-blur-sm"
            >
              <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-xl bg-black/5 text-muted">
                <Icon name="calendar" />
              </div>
              <h3 className="text-xs font-bold text-ink">
                {hasSubmission
                  ? "No ranked preferences submitted"
                  : "No scheduling preferences submitted"}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted">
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

              <ol className="space-y-2.5" data-testid="preferences-list">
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

          <div className="rounded-xl border border-white/80 bg-white/60 p-3.5">
            <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#62666f]">
              Student Note
            </h4>
            {data.note.trim() ? (
              <p
                data-testid="student-preference-note"
                className="rounded-lg border border-black/5 bg-white/70 p-2.5 text-xs italic text-ink whitespace-pre-wrap"
              >
                “{data.note}”
              </p>
            ) : (
              <p className="text-xs italic text-muted">
                No supplementary preference note submitted by the student.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
