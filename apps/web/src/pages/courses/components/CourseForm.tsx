import { useEffect, useRef, useState, type FormEvent } from "react";
import { glassButton, glassPanel } from "../../../shared/ui/styles";
import {
  availableCourseTypes,
  availableSeasons,
  availableSemesters,
  courseToFormValues,
  emptyCourseForm,
  standardMajors,
  type CourseCatalogueEntry,
  type CourseFormValues,
  type CourseTypeOption,
  type OfferingSeasonOption,
} from "../course-form";

const labelClass = "mb-1.5 block text-xs font-semibold text-ink";
export const courseInputClass =
  "w-full rounded-xl border border-white/80 bg-white/70 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-black/15 disabled:opacity-50 transition-all";

type CourseFormProps = {
  courses: CourseCatalogueEntry[];
  editingCourse: CourseCatalogueEntry | null;
  creating: boolean;
  updating: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>, values: CourseFormValues) => void;
};

export function CourseForm({
  courses,
  editingCourse,
  creating,
  updating,
  onClose,
  onSubmit,
}: CourseFormProps) {
  const [values, setValues] = useState<CourseFormValues>(() =>
    editingCourse
      ? courseToFormValues(editingCourse)
      : {
          ...emptyCourseForm,
          majors: [...emptyCourseForm.majors],
          recommendedSemesters: [...emptyCourseForm.recommendedSemesters],
          offeringSeasons: [...emptyCourseForm.offeringSeasons],
          prerequisites: [...emptyCourseForm.prerequisites],
        },
  );
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setTimeout(() => formHeadingRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }, []);

  function toggleMajor(major: string) {
    setValues((prev) => ({
      ...prev,
      majors: prev.majors.includes(major)
        ? prev.majors.filter((item) => item !== major)
        : [...prev.majors, major],
    }));
  }

  function toggleSemester(semester: number) {
    setValues((prev) => ({
      ...prev,
      recommendedSemesters: prev.recommendedSemesters.includes(semester)
        ? prev.recommendedSemesters.filter((item) => item !== semester)
        : [...prev.recommendedSemesters, semester].sort((a, b) => a - b),
    }));
  }

  function toggleSeason(season: OfferingSeasonOption) {
    setValues((prev) => ({
      ...prev,
      offeringSeasons: prev.offeringSeasons.includes(season)
        ? prev.offeringSeasons.filter((item) => item !== season)
        : [...prev.offeringSeasons, season],
    }));
  }

  function togglePrerequisite(code: string) {
    setValues((prev) => ({
      ...prev,
      prerequisites: prev.prerequisites.includes(code)
        ? prev.prerequisites.filter((item) => item !== code)
        : [...prev.prerequisites, code],
    }));
  }

  return (
    <section
      className={`${glassPanel} mb-8 p-6 shadow-xl transition-all`}
      aria-labelledby="create-course-heading"
    >
      <div className="mb-5 flex items-center justify-between border-b border-black/10 pb-4">
        <div>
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
          onClick={onClose}
          disabled={updating}
          className="text-xs font-semibold text-muted hover:text-ink cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={(event) => onSubmit(event, values)} className="flex flex-col gap-5">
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
              value={values.code}
              onChange={(e) => setValues({ ...values, code: e.target.value })}
              className={courseInputClass}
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
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
              className={courseInputClass}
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
              value={values.creditHours}
              onChange={(e) => setValues({ ...values, creditHours: e.target.value })}
              className={courseInputClass}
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
                  onClick={() => setValues({ ...values, courseType: type as CourseTypeOption })}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold capitalize transition-all ${
                    values.courseType === type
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
              value={values.faculty}
              onChange={(e) => setValues({ ...values, faculty: e.target.value })}
              className={courseInputClass}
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
                const isSelected = values.majors.includes(major);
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
                const isSelected = values.offeringSeasons.includes(season);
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
              const isSelected = values.recommendedSemesters.includes(sem);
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
                    c.code.toLowerCase() !== values.code.toLowerCase().trim(),
                )
                .map((course) => {
                  const isSelected = values.prerequisites.includes(course.code);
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
          {values.prerequisites.length > 0 && (
            <p className="mt-1 text-[11px] text-muted">
              Selected: {values.prerequisites.join(", ")}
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
                value={values.lectureSessions}
                onChange={(e) => setValues({ ...values, lectureSessions: e.target.value })}
                className={courseInputClass}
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
                value={values.tutorialSessions}
                onChange={(e) => setValues({ ...values, tutorialSessions: e.target.value })}
                className={courseInputClass}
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
                value={values.labSessions}
                onChange={(e) => setValues({ ...values, labSessions: e.target.value })}
                className={courseInputClass}
              />
            </div>
          </div>
        </fieldset>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} disabled={updating} className={glassButton}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={creating || updating}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white shadow-md transition-all hover:bg-ink/85 disabled:opacity-50"
          >
            {editingCourse
              ? updating
                ? "Saving changes..."
                : "Save Course Changes"
              : creating
                ? "Creating..."
                : "Save Course to Catalogue"}
          </button>
        </div>
      </form>
    </section>
  );
}
