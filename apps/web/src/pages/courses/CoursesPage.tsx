import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAccount } from "../accounts/session";
import { notify } from "../../shared/ui/messages";
import { QueryState } from "../../shared/ui/QueryState";
import { Icon } from "../../shared/ui/Icon";
import {
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { useCourses, useCreateCourse, useDeleteCourse, useUpdateCourse } from "./queries";
import { CourseImportPanel } from "./CourseImportPanel";
import { CourseForm, courseInputClass } from "./components/CourseForm";
import { CourseDetailsDialog } from "./components/CourseDetailsDialog";
import {
  canCreateCourses,
  toCreateCourseBody,
  toUpdateCourseBody,
  type CourseCatalogueEntry,
  type CourseFormValues,
} from "./course-form";

const pillBadge =
  "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide capitalize";

export function CoursesPage() {
  const account = useAccount();
  const isAdministrator = canCreateCourses(account.data?.role);
  const coursesQuery = useCourses(true);
  const createMutation = useCreateCourse();
  const deleteMutation = useDeleteCourse();
  const updateMutation = useUpdateCourse();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseCatalogueEntry | null>(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCourse, setSelectedCourse] = useState<CourseCatalogueEntry | null>(null);
  const [coursePendingDeletion, setCoursePendingDeletion] = useState<CourseCatalogueEntry | null>(
    null,
  );

  const courses = coursesQuery.data ?? [];

  const metrics = useMemo(() => {
    let coreCount = 0;
    let electiveCount = 0;
    let humaCount = 0;
    for (const c of courses) {
      if (c.courseType === "core") coreCount++;
      else if (c.courseType === "elective") electiveCount++;
      else if (c.courseType === "huma") humaCount++;
    }
    return { total: courses.length, core: coreCount, elective: electiveCount, huma: humaCount };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedTypeFilter !== "all" && c.courseType !== selectedTypeFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesCode = c.code.toLowerCase().includes(query);
        const matchesName = c.name.toLowerCase().includes(query);
        return matchesCode || matchesName;
      }
      return true;
    });
  }, [courses, selectedTypeFilter, searchQuery]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedCourse(null);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handleOpenForm() {
    if (updateMutation.isPending) return;
    setEditingCourse(null);
    setIsFormOpen(true);
  }

  function handleEditCourse(course: CourseCatalogueEntry) {
    if (updateMutation.isPending) return;
    setSelectedCourse(null);
    setEditingCourse(course);
    setIsFormOpen(true);
  }

  function handleCloseForm() {
    setIsFormOpen(false);
    setEditingCourse(null);
  }

  function handleDeleteCourse() {
    if (!coursePendingDeletion || deleteMutation.isPending) return;
    deleteMutation.mutate(coursePendingDeletion, {
      onSuccess: () => {
        if (selectedCourse?.id === coursePendingDeletion.id) setSelectedCourse(null);
        if (editingCourse?.id === coursePendingDeletion.id) handleCloseForm();
        setCoursePendingDeletion(null);
      },
    });
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>, formValues: CourseFormValues) {
    e.preventDefault();
    if (createMutation.isPending || updateMutation.isPending) return;

    if (editingCourse) {
      const update = toUpdateCourseBody(editingCourse, formValues);
      if ("error" in update) {
        notify.error(update.error);
        return;
      }
      updateMutation.mutate(
        { courseId: editingCourse.id, body: update.body },
        {
          onSuccess: (updated) => {
            handleCloseForm();
            setSelectedCourse(updated);
          },
        },
      );
      return;
    }

    const result = toCreateCourseBody(formValues);
    if ("error" in result) {
      notify.error(result.error);
      return;
    }

    createMutation.mutate(result.body, {
      onSuccess: () => {
        setIsFormOpen(false);
      },
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1140px] px-1">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Curriculum &amp; Catalogue</p>
          <h1 className={pageTitle}>Course Catalogue</h1>
          <p className={pageSubtitle}>
            Create, view and manage courses in the university catalogue with prerequisite
            dependencies and academic credits.
          </p>
        </div>
        {isAdministrator && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsImportOpen((open) => !open)}
              className="rounded-lg border border-black/15 bg-white px-4 py-2 text-xs font-semibold text-ink"
            >
              Import Courses from CSV
            </button>
            <a
              href="/api/courses/import/template"
              download="course-import-template.csv"
              className="rounded-lg border border-black/15 bg-white px-4 py-2 text-xs font-semibold text-ink"
            >
              Download CSV Template
            </a>
            <button
              type="button"
              id="create-course-btn"
              onClick={handleOpenForm}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-[0_4px_16px_rgba(9,10,15,0.15)] transition-all hover:bg-ink/85 hover:-translate-y-0.5 active:translate-y-0"
            >
              <Icon name="expand" />
              <span>Create Course</span>
            </button>
          </div>
        )}
      </div>

      {isAdministrator && isImportOpen && (
        <CourseImportPanel onClose={() => setIsImportOpen(false)} />
      )}

      {/* Top Metrics Cards */}
      <section
        className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4"
        aria-label="Catalogue metrics"
      >
        <div className={`${glassPanel} p-4 sm:p-5`}>
          <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
            Total Courses
          </span>
          <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{metrics.total}</p>
        </div>
        <div className={`${glassPanel} p-4 sm:p-5`}>
          <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
            Core Courses
          </span>
          <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{metrics.core}</p>
        </div>
        <div className={`${glassPanel} p-4 sm:p-5`}>
          <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
            Electives
          </span>
          <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{metrics.elective}</p>
        </div>
        <div className={`${glassPanel} p-4 sm:p-5`}>
          <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
            Humanities
          </span>
          <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{metrics.huma}</p>
        </div>
      </section>

      {isAdministrator && isFormOpen && (
        <CourseForm
          key={editingCourse?.id ?? "new-course"}
          courses={courses}
          editingCourse={editingCourse}
          creating={createMutation.isPending}
          updating={updateMutation.isPending}
          onClose={handleCloseForm}
          onSubmit={handleSubmit}
        />
      )}
      {/* Catalogue Filter and Search Bar */}
      <section className={`${glassPanel} mb-6 p-4`} aria-label="Filter courses">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {["all", "core", "elective", "huma"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedTypeFilter(type)}
                className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-all whitespace-nowrap ${
                  selectedTypeFilter === type
                    ? "bg-ink text-white"
                    : "border border-white/80 bg-white/60 text-ink hover:bg-white"
                }`}
              >
                {type === "all" ? "All Courses" : type}
              </button>
            ))}
          </div>
          <div className="relative min-w-[240px] max-w-sm">
            <input
              type="search"
              aria-label="Search courses"
              placeholder="Search by code or title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={courseInputClass}
            />
          </div>
        </div>
      </section>

      {/* Course Catalogue Listing */}
      <section aria-labelledby="catalogue-heading">
        <h2 id="catalogue-heading" className="sr-only">
          Course Catalogue Entries
        </h2>
        <QueryState
          pending={coursesQuery.isPending}
          error={coursesQuery.isError}
          retry={() => coursesQuery.refetch()}
        />
        {coursesQuery.data &&
          (filteredCourses.length === 0 ? (
            <div className={`${glassPanel} p-8 text-center text-muted`}>
              No courses found matching the selected filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredCourses.map((course) => {
                const typeStyle =
                  course.courseType === "core"
                    ? "bg-ink/10 text-ink border border-ink/15"
                    : course.courseType === "elective"
                      ? "bg-blue-500/15 text-blue-900 border border-blue-400/30"
                      : "bg-amber-500/15 text-amber-900 border border-amber-400/30";

                return (
                  <article
                    key={course.id}
                    className={`${glassPanel} p-5 flex flex-col justify-between transition-all hover:shadow-[0_12px_28px_rgba(9,10,15,0.08)]`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold tracking-tight text-ink">
                            {course.code}
                          </span>
                          <span className={`${pillBadge} ${typeStyle}`}>{course.courseType}</span>
                        </div>
                        <span className="text-xs font-semibold text-muted">
                          {course.creditHours !== null ? `${course.creditHours} hrs` : "—"}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-base font-semibold text-ink leading-snug">
                        {course.name}
                      </h3>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#555964]">
                        <span>
                          <strong className="text-ink">Faculty:</strong> {course.faculty} (
                          {course.majors.join(", ")})
                        </span>
                        <span>
                          <strong className="text-ink">Sem:</strong>{" "}
                          {course.recommendedSemesters.join(", ")}
                        </span>
                        <span>
                          <strong className="text-ink">Season:</strong>{" "}
                          {course.offeringSeasons.join(", ")}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-black/5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 overflow-hidden">
                        <span className="text-muted font-medium shrink-0">Prerequisites:</span>
                        {course.prerequisites && course.prerequisites.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {course.prerequisites.map((p) => (
                              <span
                                key={p}
                                className="font-mono px-1.5 py-0.5 rounded bg-black/5 text-[11px] font-semibold text-ink"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted italic">None</span>
                        )}
                      </div>

                      {course.requiredSessions && (
                        <span className="text-[11px] text-muted shrink-0">
                          {course.requiredSessions.lecture}L · {course.requiredSessions.tutorial}T ·{" "}
                          {course.requiredSessions.lab}Lab
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCourse(course)}
                      className="mt-4 inline-flex w-fit cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink underline decoration-black/25 underline-offset-4 transition-colors hover:text-black hover:decoration-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/15"
                    >
                      View course details
                      <Icon name="arrow" />
                    </button>
                    {isAdministrator && (
                      <button
                        type="button"
                        onClick={() => setCoursePendingDeletion(course)}
                        className="mt-3 inline-flex w-fit cursor-pointer items-center text-xs font-semibold text-red-700 underline decoration-red-300 underline-offset-4 transition-colors hover:text-red-900 hover:decoration-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                      >
                        Delete course
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          ))}
      </section>

      {selectedCourse && (
        <CourseDetailsDialog
          course={selectedCourse}
          canEdit={isAdministrator}
          saving={updateMutation.isPending}
          onClose={() => setSelectedCourse(null)}
          onEdit={() => handleEditCourse(selectedCourse)}
        />
      )}
      {coursePendingDeletion && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/20 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={() => !deleteMutation.isPending && setCoursePendingDeletion(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-course-heading"
            className={`${glassPanel} w-full max-w-md p-6 shadow-[0_24px_64px_-8px_rgba(9,10,15,0.18)]`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="delete-course-heading" className="mt-1 text-xl font-bold text-ink">
              Delete {coursePendingDeletion.code}?
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              This permanently removes{" "}
              <span className="font-semibold text-ink">{coursePendingDeletion.name}</span> from the
              course catalogue. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setCoursePendingDeletion(null)}
                className={glassButton}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={handleDeleteCourse}
                className="cursor-pointer rounded-xl bg-red-700 px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete course"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
