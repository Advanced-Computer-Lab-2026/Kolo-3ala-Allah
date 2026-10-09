import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
import {
  availableCourseTypes,
  availableSeasons,
  availableSemesters,
  canCreateCourses,
  courseToFormValues,
  emptyCourseForm,
  standardMajors,
  toCreateCourseBody,
  toUpdateCourseBody,
  type CourseCatalogueEntry,
  type CourseFormValues,
  type CourseTypeOption,
  type OfferingSeasonOption,
} from "./course-form";

const labelClass = "mb-1.5 block text-xs font-semibold text-ink";
const inputClass =
  "w-full rounded-xl border border-white/80 bg-white/70 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-black/15 disabled:opacity-50 transition-all";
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
  const [formValues, setFormValues] = useState<CourseFormValues>(emptyCourseForm);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCourse, setSelectedCourse] = useState<CourseCatalogueEntry | null>(null);
  const [coursePendingDeletion, setCoursePendingDeletion] = useState<CourseCatalogueEntry | null>(
    null,
  );
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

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
    setFormValues(emptyCourseForm);
    setIsFormOpen(true);
    setTimeout(() => formHeadingRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function handleEditCourse(course: CourseCatalogueEntry) {
    if (updateMutation.isPending) return;
    setSelectedCourse(null);
    setEditingCourse(course);
    setFormValues(courseToFormValues(course));
    setIsFormOpen(true);
    setTimeout(() => formHeadingRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function handleCloseForm() {
    setIsFormOpen(false);
    setEditingCourse(null);
    setFormValues(emptyCourseForm);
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

  function toggleMajor(major: string) {
    setFormValues((prev) => {
      const exists = prev.majors.includes(major);
      const next = exists ? prev.majors.filter((m) => m !== major) : [...prev.majors, major];
      return { ...prev, majors: next };
    });
  }

  function toggleSemester(sem: number) {
    setFormValues((prev) => {
      const exists = prev.recommendedSemesters.includes(sem);
      const next = exists
        ? prev.recommendedSemesters.filter((s) => s !== sem)
        : [...prev.recommendedSemesters, sem].sort((a, b) => a - b);
      return { ...prev, recommendedSemesters: next };
    });
  }

  function toggleSeason(season: OfferingSeasonOption) {
    setFormValues((prev) => {
      const exists = prev.offeringSeasons.includes(season);
      const next = exists
        ? prev.offeringSeasons.filter((s) => s !== season)
        : [...prev.offeringSeasons, season];
      return { ...prev, offeringSeasons: next };
    });
  }

  function togglePrerequisite(code: string) {
    setFormValues((prev) => {
      const exists = prev.prerequisites.includes(code);
      const next = exists
        ? prev.prerequisites.filter((p) => p !== code)
        : [...prev.prerequisites, code];
      return { ...prev, prerequisites: next };
    });
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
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
        setFormValues(emptyCourseForm);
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

      {/* Course Creation (Requirement 18) and Update (Requirement 20) Form */}
      {isAdministrator && isFormOpen && (
        <section
          className={`${glassPanel} mb-8 p-6 shadow-xl transition-all`}
          aria-labelledby="create-course-heading"
        >
          <div className="mb-5 flex items-center justify-between border-b border-black/10 pb-4">
            <div>
              <p className={eyebrow}>{editingCourse ? "Requirement 20" : "Requirement 18"}</p>
              <h2
                id="create-course-heading"
                ref={formHeadingRef}
                className="text-xl font-bold text-ink"
              >
                {editingCourse
                  ? `Update ${editingCourse.code} in Catalogue`
                  : "Create Course in Catalogue"}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleCloseForm}
              disabled={updateMutation.isPending}
              className="text-xs font-semibold text-muted hover:text-ink cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="course-code-input" className={labelClass}>
                  Course Code <span className="text-red-500">*</span>
                </label>
                <input
                  id="course-code-input"
                  required
                  type="text"
                  placeholder="e.g. CSEN 102"
                  value={formValues.code}
                  onChange={(e) => setFormValues({ ...formValues, code: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="course-name-input" className={labelClass}>
                  Course Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="course-name-input"
                  required
                  type="text"
                  placeholder="e.g. Introduction to Computer Science"
                  value={formValues.name}
                  onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="credit-hours-input" className={labelClass}>
                  Credit Hours <span className="text-red-500">*</span>
                </label>
                <input
                  id="credit-hours-input"
                  required
                  type="number"
                  min="0"
                  step="0.5"
                  value={formValues.creditHours}
                  onChange={(e) => setFormValues({ ...formValues, creditHours: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Course Type <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2 pt-1">
                  {availableCourseTypes.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() =>
                        setFormValues({ ...formValues, courseType: type as CourseTypeOption })
                      }
                      className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold capitalize transition-all ${
                        formValues.courseType === type
                          ? "bg-ink text-white shadow-sm"
                          : "border border-white/80 bg-white/70 text-ink hover:bg-white"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="faculty-input" className={labelClass}>
                  Faculty <span className="text-red-500">*</span>
                </label>
                <input
                  id="faculty-input"
                  required
                  type="text"
                  placeholder="e.g. MET"
                  value={formValues.faculty}
                  onChange={(e) => setFormValues({ ...formValues, faculty: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Eligible Major(s) <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {standardMajors.map((major) => {
                    const isSelected = formValues.majors.includes(major);
                    return (
                      <button
                        key={major}
                        type="button"
                        onClick={() => toggleMajor(major)}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                          isSelected
                            ? "bg-ink text-white"
                            : "border border-white/80 bg-white/70 text-ink hover:bg-white"
                        }`}
                      >
                        {isSelected ? "✓ " : ""}
                        {major}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Offering Season(s) <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {availableSeasons.map((season) => {
                    const isSelected = formValues.offeringSeasons.includes(season);
                    return (
                      <button
                        key={season}
                        type="button"
                        onClick={() => toggleSeason(season)}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-all ${
                          isSelected
                            ? "bg-ink text-white"
                            : "border border-white/80 bg-white/70 text-ink hover:bg-white"
                        }`}
                      >
                        {isSelected ? "✓ " : ""}
                        {season}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className={labelClass}>
                Recommended Semester(s) <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {availableSemesters.map((sem) => {
                  const isSelected = formValues.recommendedSemesters.includes(sem);
                  return (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => toggleSemester(sem)}
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                        isSelected
                          ? "bg-ink text-white"
                          : "border border-white/80 bg-white/70 text-ink hover:bg-white"
                      }`}
                    >
                      Sem {sem}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Prerequisites */}
            <div>
              <label className={labelClass}>Prerequisites (from existing catalogue courses)</label>
              <div className="flex flex-wrap gap-1.5 pt-1 max-h-36 overflow-y-auto rounded-xl border border-white/60 bg-white/40 p-2.5">
                {courses.length === 0 ? (
                  <span className="text-xs text-muted">No courses currently in catalogue.</span>
                ) : (
                  courses
                    .filter(
                      (c) =>
                        c.id !== editingCourse?.id &&
                        c.code.toLowerCase() !== formValues.code.toLowerCase().trim(),
                    )
                    .map((course) => {
                      const isSelected = formValues.prerequisites.includes(course.code);
                      return (
                        <button
                          key={course.code}
                          type="button"
                          onClick={() => togglePrerequisite(course.code)}
                          className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-mono font-medium transition-all ${
                            isSelected
                              ? "bg-ink text-white shadow-xs"
                              : "border border-white/80 bg-white/80 text-ink hover:bg-white"
                          }`}
                          title={course.name}
                        >
                          {isSelected ? "✓ " : ""}
                          {course.code}
                        </button>
                      );
                    })
                )}
              </div>
              {formValues.prerequisites.length > 0 && (
                <p className="mt-1 text-[11px] text-muted">
                  Selected: {formValues.prerequisites.join(", ")}
                </p>
              )}
            </div>

            {/* Required Weekly Sessions */}
            <fieldset className="rounded-xl border border-white/80 bg-white/40 p-3.5">
              <legend className="text-[11px] font-bold text-muted uppercase tracking-wider px-1">
                Weekly Session Requirements
              </legend>
              <div className="grid grid-cols-3 gap-3 mt-1">
                <div>
                  <label
                    htmlFor="lecture-sessions-input"
                    className="block text-[11px] font-semibold text-ink mb-1"
                  >
                    Lectures
                  </label>
                  <input
                    id="lecture-sessions-input"
                    type="number"
                    min="0"
                    value={formValues.lectureSessions}
                    onChange={(e) =>
                      setFormValues({ ...formValues, lectureSessions: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="tutorial-sessions-input"
                    className="block text-[11px] font-semibold text-ink mb-1"
                  >
                    Tutorials
                  </label>
                  <input
                    id="tutorial-sessions-input"
                    type="number"
                    min="0"
                    value={formValues.tutorialSessions}
                    onChange={(e) =>
                      setFormValues({ ...formValues, tutorialSessions: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="lab-sessions-input"
                    className="block text-[11px] font-semibold text-ink mb-1"
                  >
                    Labs
                  </label>
                  <input
                    id="lab-sessions-input"
                    type="number"
                    min="0"
                    value={formValues.labSessions}
                    onChange={(e) => setFormValues({ ...formValues, labSessions: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </fieldset>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseForm}
                disabled={updateMutation.isPending}
                className={glassButton}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white shadow-md transition-all hover:bg-ink/85 disabled:opacity-50"
              >
                {editingCourse
                  ? updateMutation.isPending
                    ? "Saving changes..."
                    : "Save Course Changes"
                  : createMutation.isPending
                    ? "Creating..."
                    : "Save Course to Catalogue"}
              </button>
            </div>
          </form>
        </section>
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
              className={inputClass}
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/20 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={() => setSelectedCourse(null)}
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
                    {selectedCourse.code}
                  </h2>
                  <span className={`${pillBadge} bg-ink/10 text-ink border border-ink/15`}>
                    {selectedCourse.courseType}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold text-ink">{selectedCourse.name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {isAdministrator && (
                  <button
                    type="button"
                    onClick={() => handleEditCourse(selectedCourse)}
                    disabled={updateMutation.isPending}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-3.5 py-2.5 text-[12px] font-semibold text-white shadow-md transition-all hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={`Edit course ${selectedCourse.code}`}
                  >
                    Edit course
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCourse(null)}
                  className={glassButton}
                  aria-label="Close course details"
                >
                  Close
                </button>
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Credit hours</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {selectedCourse.creditHours === null
                    ? "Not specified"
                    : selectedCourse.creditHours}
                </dd>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Faculty</dt>
                <dd className="mt-1 font-semibold text-ink">{selectedCourse.faculty}</dd>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Eligible majors</dt>
                <dd className="mt-1 font-semibold text-ink">{selectedCourse.majors.join(", ")}</dd>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Recommended semester</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {selectedCourse.recommendedSemesters.join(", ")}
                </dd>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Offering season</dt>
                <dd className="mt-1 font-semibold capitalize text-ink">
                  {selectedCourse.offeringSeasons.join(", ")}
                </dd>
              </div>
              <div className="rounded-xl border border-white/80 bg-white/50 p-4">
                <dt className="text-xs font-semibold text-muted">Weekly sessions</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {selectedCourse.requiredSessions
                    ? `${selectedCourse.requiredSessions.lecture} lecture · ${selectedCourse.requiredSessions.tutorial} tutorial · ${selectedCourse.requiredSessions.lab} lab`
                    : "Not specified"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-xl border border-white/80 bg-white/50 p-4">
              <h3 className="text-xs font-semibold text-muted">Prerequisites</h3>
              {selectedCourse.prerequisites.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedCourse.prerequisites.map((prerequisite) => (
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
            <p className={eyebrow}>Requirement 21</p>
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
