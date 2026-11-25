import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../../../shared/ui/Icon";
import {
  fieldInput,
  glassButton,
  glassPanel,
  inputIcon,
  pressable,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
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
export const courseInputClass = fieldInput;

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
  const [prerequisiteSearch, setPrerequisiteSearch] = useState("");
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    formHeadingRef.current?.focus({ preventScroll: true });
    formHeadingRef.current?.scrollIntoView?.({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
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
      className={`${glassPanel} mb-8 p-6 motion-safe:animate-rise`}
      aria-labelledby="create-course-heading"
    >
      <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
        <div>
          <h2
            id="create-course-heading"
            ref={formHeadingRef}
            tabIndex={-1}
            className="text-xl font-bold text-ink"
          >
            {editingCourse
              ? `Update ${editingCourse.code} in Catalogue`
              : "Create Course in Catalogue"}
          </h2>
        </div>
        <button type="button" onClick={onClose} disabled={updating} className={glassButton}>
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
            <div role="group" aria-label="Course type" className="flex gap-2 pt-1">
              {availableCourseTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={values.courseType === type}
                  onClick={() => setValues({ ...values, courseType: type as CourseTypeOption })}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold capitalize ${pressable} ${
                    values.courseType === type
                      ? "bg-accent text-white"
                      : "border border-line bg-white text-ink hover:bg-wash"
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
            <div role="group" aria-label="Eligible majors" className="flex flex-wrap gap-2 pt-1">
              {standardMajors.map((major) => {
                const isSelected = values.majors.includes(major);
                return (
                  <button
                    key={major}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleMajor(major)}
                    className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold ${pressable} ${
                      isSelected
                        ? "bg-accent text-white"
                        : "border border-line bg-white text-ink hover:bg-wash"
                    }`}
                  >
                    {isSelected && (
                      <Icon
                        name="check"
                        className="mr-1 -ml-0.5 inline size-4 align-[-3px] motion-safe:animate-pop-in"
                      />
                    )}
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
            <div role="group" aria-label="Offering seasons" className="flex flex-wrap gap-2 pt-1">
              {availableSeasons.map((season) => {
                const isSelected = values.offeringSeasons.includes(season);
                return (
                  <button
                    key={season}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleSeason(season)}
                    className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold capitalize ${pressable} ${
                      isSelected
                        ? "bg-accent text-white"
                        : "border border-line bg-white text-ink hover:bg-wash"
                    }`}
                  >
                    {isSelected && (
                      <Icon
                        name="check"
                        className="mr-1 -ml-0.5 inline size-4 align-[-3px] motion-safe:animate-pop-in"
                      />
                    )}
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
          <div
            role="group"
            aria-label="Recommended semesters"
            className="flex flex-wrap gap-1.5 pt-1"
          >
            {availableSemesters.map((sem) => {
              const isSelected = values.recommendedSemesters.includes(sem);
              return (
                <button
                  key={sem}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleSemester(sem)}
                  className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold ${pressable} ${
                    isSelected
                      ? "bg-accent text-white"
                      : "border border-line bg-white text-ink hover:bg-wash"
                  }`}
                >
                  {isSelected && (
                    <Icon
                      name="check"
                      className="mr-1 -ml-0.5 inline size-4 align-[-3px] motion-safe:animate-pop-in"
                    />
                  )}
                  Sem {sem}
                </button>
              );
            })}
          </div>
        </div>

        <fieldset className="min-w-0 border-0 p-0">
          <legend className={labelClass}>Prerequisites</legend>
          <label htmlFor="prerequisite-search" className="block text-xs text-muted">
            Search by course code or name
          </label>
          <div className="group relative mt-1 flex items-center">
            <Icon name="search" className={inputIcon} />
            <input
              id="prerequisite-search"
              type="search"
              value={prerequisiteSearch}
              onChange={(event) => setPrerequisiteSearch(event.target.value)}
              className={`${courseInputClass} pl-10`}
            />
          </div>
          {values.prerequisites.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Selected prerequisites">
              {values.prerequisites.map((code) => {
                const course = courses.find((item) => item.code === code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => togglePrerequisite(code)}
                    className={glassButton}
                    aria-label={`Remove prerequisite ${code}${course ? ` ${course.name}` : ""}`}
                  >
                    {code}
                    {course ? ` · ${course.name}` : ""} ×
                  </button>
                );
              })}
            </div>
          )}
          <div
            role="group"
            aria-label="Available prerequisites"
            className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-line bg-white p-2"
          >
            {courses
              .filter(
                (course) =>
                  course.id !== editingCourse?.id &&
                  course.code.toLowerCase() !== values.code.toLowerCase().trim() &&
                  `${course.code} ${course.name}`
                    .toLowerCase()
                    .includes(prerequisiteSearch.toLowerCase().trim()),
              )
              .map((course) => (
                <button
                  key={course.code}
                  type="button"
                  aria-pressed={values.prerequisites.includes(course.code)}
                  onClick={() => togglePrerequisite(course.code)}
                  className={`${pressable} block min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-wash focus-visible:outline-2 focus-visible:outline-secondary`}
                >
                  <span className="font-semibold">{course.code}</span> · {course.name}
                  {values.prerequisites.includes(course.code) ? " · Selected" : ""}
                </button>
              ))}
          </div>
        </fieldset>

        {/* Required Weekly Sessions */}
        <fieldset className="min-w-0 border-0 p-0">
          <legend className="px-1 text-xs font-semibold text-muted">
            Weekly Session Requirements
          </legend>
          <div className="mt-1 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-3">
            <div>
              <label
                htmlFor="lecture-sessions-input"
                className="block text-xs font-semibold text-ink mb-1"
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
                className="block text-xs font-semibold text-ink mb-1"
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
                className="block text-xs font-semibold text-ink mb-1"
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
          <button type="submit" disabled={creating || updating} className={primaryButton}>
            {(creating || updating) && <span aria-hidden="true" className={spinner} />}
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
