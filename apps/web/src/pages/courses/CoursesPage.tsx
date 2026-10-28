import { useMemo, useState, type FormEvent } from "react";
import { useAccount } from "../accounts/session";
import { notify } from "../../shared/ui/messages";
import { QueryState } from "../../shared/ui/QueryState";
import { ConfirmDialog } from "../../shared/ui/Dialog";
import { Icon } from "../../shared/ui/Icon";
import {
  glassButton,
  glassPanel,
  pageIntro,
  pageTitle,
  primaryButton,
  textLink,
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
  "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold tracking-wide capitalize";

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
          <h1 className={pageTitle}>Course catalogue</h1>
        </div>
        {isAdministrator && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsImportOpen((open) => !open)}
              className={glassButton}
            >
              Import Courses from CSV
            </button>
            <a
              href="/api/courses/import/template"
              download="course-import-template.csv"
              className={glassButton}
            >
              Download CSV Template
            </a>
            <button
              type="button"
              id="create-course-btn"
              onClick={handleOpenForm}
              className={primaryButton}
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

      <section
        className="mb-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted"
        aria-label="Catalogue metrics"
      >
        <p>
          <strong className="font-semibold text-ink">{metrics.total}</strong> courses
        </p>
        <p>
          <strong className="font-semibold text-ink">{metrics.core}</strong> core
        </p>
        <p>
          <strong className="font-semibold text-ink">{metrics.elective}</strong> electives
        </p>
        <p>
          <strong className="font-semibold text-ink">{metrics.huma}</strong> humanities
        </p>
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
      <section className="mb-6 border-y border-line py-4" aria-label="Filter courses">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Course type filter"
            className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0"
          >
            {["all", "core", "elective", "huma"].map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={selectedTypeFilter === type}
                onClick={() => setSelectedTypeFilter(type)}
                className={`min-h-11 cursor-pointer rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  selectedTypeFilter === type
                    ? "bg-accent text-white"
                    : "border border-line bg-white text-ink hover:bg-white"
                }`}
              >
                {type === "all"
                  ? "All Courses"
                  : type === "huma"
                    ? "Humanities"
                    : type === "core"
                      ? "Core"
                      : "Elective"}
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
                    ? "bg-wash text-secondary border border-line"
                    : course.courseType === "elective"
                      ? "bg-wash text-secondary border border-line"
                      : "bg-wash text-secondary border border-line";

                return (
                  <article
                    key={course.id}
                    className={`${glassPanel} p-5 flex flex-col justify-between `}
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

                    <div className="mt-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t border-line pt-3 text-xs">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                        <span className="text-muted font-medium shrink-0">Prerequisites:</span>
                        {course.prerequisites && course.prerequisites.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {course.prerequisites.map((p) => (
                              <span
                                key={p}
                                className="font-mono px-1.5 py-0.5 rounded bg-wash text-xs font-semibold text-ink"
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
                        <span className="text-xs text-muted shrink-0">
                          {course.requiredSessions.lecture}L · {course.requiredSessions.tutorial}T ·{" "}
                          {course.requiredSessions.lab}Lab
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`View course details ${course.code}`}
                      onClick={() => setSelectedCourse(course)}
                      className={`${textLink} mt-4 w-fit`}
                    >
                      View course details
                      <Icon name="arrow" />
                    </button>
                    {isAdministrator && (
                      <button
                        type="button"
                        aria-label={`Delete course ${course.code}`}
                        onClick={() => setCoursePendingDeletion(course)}
                        className="mt-3 inline-flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold text-red-800 underline decoration-red-300 underline-offset-4 transition-colors hover:text-red-900 hover:decoration-red-900 focus-visible:outline-2 focus-visible:outline-accent"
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
        <ConfirmDialog
          title={`Delete ${coursePendingDeletion.code}?`}
          description={
            <>
              <p>
                This permanently removes {coursePendingDeletion.name} from the course catalogue.
                This cannot be undone.
              </p>
              {deleteMutation.isError && (
                <p role="alert" className="mt-3 text-red-800">
                  {deleteMutation.error.message}
                </p>
              )}
            </>
          }
          onCancel={() => setCoursePendingDeletion(null)}
          onConfirm={handleDeleteCourse}
          pending={deleteMutation.isPending}
          confirmLabel="Delete course"
          danger
        />
      )}
    </div>
  );
}
