import type { ReactNode } from "react";
import { Dialog } from "../../../shared/ui/Dialog";
import { Icon } from "../../../shared/ui/Icon";
import { PanelBody, PanelFooter, PanelHeader, PanelSection } from "../../../shared/ui/SidePanel";
import type { CourseCatalogueEntry } from "../course-form";
import { badge, iconLean, primaryButton, sessionComponentStyles } from "../../../shared/ui/styles";

type SessionKind = keyof typeof sessionComponentStyles;

const sessionKinds: readonly { kind: SessionKind; singular: string; plural: string }[] = [
  { kind: "lecture", singular: "lecture", plural: "lectures" },
  { kind: "tutorial", singular: "tutorial", plural: "tutorials" },
  { kind: "lab", singular: "lab", plural: "labs" },
];

const chip =
  "inline-flex min-h-7 items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 text-sm font-medium text-ink ring-1 ring-line ring-inset";

export function CourseDetailsDialog({
  course,
  canEdit,
  saving,
  onClose,
  onEdit,
}: {
  course: CourseCatalogueEntry;
  canEdit: boolean;
  saving: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const sessions = course.requiredSessions ?? null;
  const totalSessions = sessions ? sessions.lecture + sessions.tutorial + sessions.lab : 0;
  const semesters = [...course.recommendedSemesters].sort((a, b) => a - b);

  return (
    <Dialog labelledBy="course-details-heading" onClose={onClose} placement="floating">
      <PanelHeader
        titleId="course-details-heading"
        context={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-ink">{course.code}</span>
            <span className={`${badge.accent} capitalize`}>{course.courseType}</span>
          </span>
        }
        title={course.name}
        meta={course.faculty}
        closeLabel="Close course details"
      />
      <PanelBody>
        <div className="motion-safe:animate-rise">
          <PanelSection label="Course load">
            <div className="grid grid-cols-2 gap-3">
              <HeroFigure
                icon="clock"
                value={course.creditHours ?? "–"}
                label={
                  course.creditHours === null
                    ? "Credit hours not specified"
                    : course.creditHours === 1
                      ? "credit hour"
                      : "credit hours"
                }
              />
              <HeroFigure
                icon="calendar"
                value={sessions ? totalSessions : "–"}
                label={
                  sessions
                    ? totalSessions === 1
                      ? "session each week"
                      : "sessions each week"
                    : "Weekly sessions not specified"
                }
              />
            </div>

            {sessions && totalSessions > 0 && (
              <div className="mt-4">
                <div
                  aria-hidden="true"
                  className="flex h-2 origin-left gap-0.5 overflow-hidden rounded-full motion-safe:animate-draw-x"
                >
                  {sessionKinds.map(({ kind }) =>
                    sessions[kind] > 0 ? (
                      <span
                        key={kind}
                        className={`${sessionComponentStyles[kind].marker} min-w-2`}
                        style={{ flexGrow: sessions[kind], flexBasis: 0 }}
                      />
                    ) : null,
                  )}
                </div>
                <ul
                  className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm"
                  aria-label="Weekly session mix"
                >
                  {sessionKinds.map(({ kind, singular, plural }) => {
                    const count = sessions[kind];
                    return (
                      <li
                        key={kind}
                        className={`flex items-center gap-2 ${count === 0 ? "text-muted" : "text-ink"}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-2.5 shrink-0 rounded-sm ${count === 0 ? "bg-line" : sessionComponentStyles[kind].marker}`}
                        />
                        <span>
                          <span className="font-semibold tabular-nums">{count}</span>{" "}
                          {count === 1 ? singular : plural}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </PanelSection>

          <PanelSection title="Availability">
            <dl className="grid gap-4 text-sm">
              <ChipGroup label="Offered in" empty="No offering season set">
                {course.offeringSeasons.map((season) => (
                  <li key={season} className={`${chip} capitalize`}>
                    <Icon name="calendar" className="size-4 text-secondary" />
                    {season}
                  </li>
                ))}
              </ChipGroup>
              <ChipGroup label="Recommended semester" empty="No recommended semester set">
                {semesters.map((semester) => (
                  <li key={semester} className={chip}>
                    Semester <span className="tabular-nums">{semester}</span>
                  </li>
                ))}
              </ChipGroup>
              <ChipGroup label="Eligible majors" empty="No eligible majors set">
                {course.majors.map((major) => (
                  <li key={major} className={chip}>
                    <Icon name="users" className="size-4 text-secondary" />
                    {major}
                  </li>
                ))}
              </ChipGroup>
            </dl>
          </PanelSection>

          <PanelSection
            title="Prerequisites"
            aside={
              course.prerequisites.length > 0 ? (
                <span className={`${badge.neutral} tabular-nums`}>
                  {course.prerequisites.length} required
                </span>
              ) : undefined
            }
          >
            {course.prerequisites.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label="Prerequisite courses">
                {course.prerequisites.map((prerequisite) => (
                  <li
                    key={prerequisite}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 py-1 font-mono text-sm font-semibold text-ink shadow-[0_1px_2px_#202c3908]"
                  >
                    <Icon name="book" className="size-4 text-secondary" />
                    {prerequisite}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Icon name="check" className="size-4 shrink-0 text-emerald-700" />
                This course has no prerequisites.
              </p>
            )}
          </PanelSection>
        </div>
      </PanelBody>
      {canEdit && (
        <PanelFooter>
          <button
            type="button"
            onClick={onEdit}
            disabled={saving}
            className={`${primaryButton} w-full min-[400px]:w-auto`}
            aria-label={`Edit course ${course.code}`}
          >
            Edit course
            <Icon name="arrow" className={`size-4 ${iconLean}`} />
          </button>
        </PanelFooter>
      )}
    </Dialog>
  );
}

function HeroFigure({
  icon,
  value,
  label,
}: {
  icon: "clock" | "calendar";
  value: ReactNode;
  label: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-lg bg-wash text-secondary">
        <Icon name={icon} className="size-[18px]" />
      </span>
      <p className="min-w-0">
        <span className="block text-3xl leading-none font-semibold tracking-tight text-ink tabular-nums">
          {value}
        </span>
        <span className="mt-1 block text-sm leading-snug text-muted">{label}</span>
      </p>
    </div>
  );
}

function ChipGroup({
  label,
  empty,
  children,
}: {
  label: string;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <div className="min-w-0">
      <dt className="mb-1.5 text-xs font-medium text-muted">{label}</dt>
      <dd>
        {children.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">{children}</ul>
        ) : (
          <span className="text-muted">{empty}</span>
        )}
      </dd>
    </div>
  );
}
