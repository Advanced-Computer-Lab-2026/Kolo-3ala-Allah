import { useMemo, type Ref } from "react";
import { Icon } from "../../../shared/ui/Icon";
import { fieldInput, glassPanel, iconLean, inputIcon, pressable } from "../../../shared/ui/styles";

export type NormalStudentOption = {
  id: string;
  fullName: string;
  studentId: string | null;
};

export function NormalStudentPicker({
  students,
  search,
  onSearchChange,
  onSelect,
  searchRef,
}: {
  students: NormalStudentOption[];
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (id: string) => void;
  searchRef?: Ref<HTMLInputElement>;
}) {
  const query = search.trim().toLowerCase();
  const matches = useMemo(
    () =>
      query
        ? students.filter(
            (student) =>
              student.fullName.toLowerCase().includes(query) ||
              (student.studentId ?? "").toLowerCase().includes(query),
          )
        : students,
    [students, query],
  );

  return (
    <section
      aria-labelledby="normal-student-picker-heading"
      className={`${glassPanel} p-4 motion-safe:animate-fade-in sm:p-6`}
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h2 id="normal-student-picker-heading" className="text-base font-bold text-ink">
            Normal students
          </h2>
          <p className="mt-1 text-xs text-muted">
            Choose a student to inspect the standard groups they can swap into.
          </p>
        </div>
        <div className="w-full min-w-0 sm:w-80">
          <label htmlFor="normal-student-search" className="mb-1.5 block text-xs font-semibold">
            Search by name or student ID
          </label>
          <div className="group relative flex items-center">
            <Icon name="search" className={`size-4 ${inputIcon}`} />
            <input
              ref={searchRef}
              id="normal-student-search"
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="e.g. 64-12345 or Omar"
              aria-describedby="normal-student-count"
              className={`${fieldInput} pl-9`}
            />
          </div>
        </div>
      </div>

      <p id="normal-student-count" role="status" className="mt-4 text-xs font-semibold text-muted">
        {query
          ? `${matches.length} of ${students.length} students match`
          : `${students.length} ${students.length === 1 ? "student" : "students"}`}
      </p>

      {students.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No normal students are available to inspect.</p>
      ) : matches.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          No normal students match “{search.trim()}”. Check the spelling or search by student ID.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2">
          {matches.map((student) => (
            <li key={student.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelect(student.id)}
                className={`${pressable} group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-line bg-white px-3 py-2.5 text-left hover:border-accent hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.99]`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold break-words text-ink">
                    {student.fullName}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted tabular-nums">
                    {student.studentId ?? "No student ID"}
                  </span>
                </span>
                <Icon
                  name="chevronRight"
                  className={`size-4 text-muted group-hover:text-accent ${iconLean}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
