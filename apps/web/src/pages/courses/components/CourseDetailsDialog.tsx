import type { CourseCatalogueEntry } from "../course-form";
import { eyebrow, glassButton, glassPanel } from "../../../shared/ui/styles";

const pillBadge =
  "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide capitalize";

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
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/20 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-details-heading"
        className={`${glassPanel} max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto p-5 shadow-[0_24px_64px_-8px_rgba(9,10,15,0.18)] sm:p-7`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/10 pb-5">
          <div>
            <p className={eyebrow}>Course catalogue details</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 id="course-details-heading" className="font-mono text-xl font-bold text-ink">
                {course.code}
              </h2>
              <span className={`${pillBadge} bg-ink/10 text-ink border border-ink/15`}>
                {course.courseType}
              </span>
            </div>
            <p className="mt-1 text-base font-semibold text-ink">{course.name}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                disabled={saving}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-3.5 py-2.5 text-[12px] font-semibold text-white shadow-md transition-all hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={`Edit course ${course.code}`}
              >
                Edit course
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={glassButton}
              aria-label="Close course details"
            >
              Close
            </button>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <Detail label="Credit hours">
            {course.creditHours === null ? "Not specified" : course.creditHours}
          </Detail>
          <Detail label="Faculty">{course.faculty}</Detail>
          <Detail label="Eligible majors">{course.majors.join(", ")}</Detail>
          <Detail label="Recommended semester">{course.recommendedSemesters.join(", ")}</Detail>
          <Detail label="Offering season" capitalize>
            {course.offeringSeasons.join(", ")}
          </Detail>
          <Detail label="Weekly sessions">
            {course.requiredSessions
              ? `${course.requiredSessions.lecture} lecture · ${course.requiredSessions.tutorial} tutorial · ${course.requiredSessions.lab} lab`
              : "Not specified"}
          </Detail>
        </dl>

        <div className="mt-4 rounded-xl border border-white/80 bg-white/50 p-4">
          <h3 className="text-xs font-semibold text-muted">Prerequisites</h3>
          {course.prerequisites.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {course.prerequisites.map((prerequisite) => (
                <span
                  key={prerequisite}
                  className="rounded-md bg-black/5 px-2 py-1 font-mono text-xs font-semibold text-ink"
                >
                  {prerequisite}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">This course has no prerequisites.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function Detail({
  label,
  capitalize = false,
  children,
}: {
  label: string;
  capitalize?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/80 bg-white/50 p-4">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className={`mt-1 font-semibold text-ink${capitalize ? " capitalize" : ""}`}>
        {children}
      </dd>
    </div>
  );
}
