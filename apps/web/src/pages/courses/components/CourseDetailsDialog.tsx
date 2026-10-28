import { Dialog, DialogClose } from "../../../shared/ui/Dialog";
import type { CourseCatalogueEntry } from "../course-form";
import { eyebrow, glassButton, primaryButton } from "../../../shared/ui/styles";

const pillBadge =
  "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold tracking-wide capitalize";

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
    <Dialog labelledBy="course-details-heading" onClose={onClose} className="max-w-2xl p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className={eyebrow}>Course catalogue details</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2
              id="course-details-heading"
              tabIndex={-1}
              className="font-mono text-xl font-bold text-ink"
            >
              {course.code}
            </h2>
            <span className={`${pillBadge} border border-line bg-wash text-secondary`}>
              {course.courseType}
            </span>
          </div>
          <p className="mt-1 text-base font-semibold text-ink">{course.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              disabled={saving}
              className={primaryButton}
              aria-label={`Edit course ${course.code}`}
            >
              Edit course
            </button>
          )}
          <DialogClose type="button" className={glassButton} aria-label="Close course details">
            Close
          </DialogClose>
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

      <div className="mt-6 border-t border-line pt-4">
        <h3 className="text-xs font-semibold text-muted">Prerequisites</h3>
        {course.prerequisites.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {course.prerequisites.map((prerequisite) => (
              <span
                key={prerequisite}
                className="rounded-md bg-wash px-2 py-1 font-mono text-xs font-semibold text-ink"
              >
                {prerequisite}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-muted">This course has no prerequisites.</p>
        )}
      </div>
    </Dialog>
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
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className={`mt-1 font-semibold text-ink${capitalize ? " capitalize" : ""}`}>
        {children}
      </dd>
    </div>
  );
}
