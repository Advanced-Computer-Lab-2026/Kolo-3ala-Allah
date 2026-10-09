import { useState, type FormEvent } from "react";
import { QueryState } from "../../../shared/ui/QueryState";
import { glassPanel, glassButton } from "../../../shared/ui/styles";
import {
  useCreateStandardScheduleTemplate,
  useTemplateCreationOptions,
  type StandardScheduleTemplate,
  type StandardTemplateCreation,
  type TemplateCreationScope,
} from "../queries";
import {
  templateComponents,
  templateDays,
  templateOfferingGroups,
  selectTemplateOfferingGroup,
} from "../template-creation-form";

const fieldStyle =
  "mt-2 w-full rounded-xl border border-white bg-white/75 px-3 py-3 text-sm text-ink focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20 disabled:opacity-60";
export function CreateStandardTemplateForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (template: StandardScheduleTemplate) => void;
}) {
  const context = useTemplateCreationOptions();
  const create = useCreateStandardScheduleTemplate();
  const [academicTermId, setAcademicTermId] = useState("");
  const [major, setMajor] = useState<TemplateCreationScope["major"] | "">("");
  const [semester, setSemester] = useState("");
  const [groupNumber, setGroupNumber] = useState("");
  const [assignments, setAssignments] = useState<StandardTemplateCreation["assignments"]>([]);
  const [courseCode, setCourseCode] = useState("");
  const scope =
    academicTermId && major && semester
      ? { academicTermId, major, semester: Number(semester) }
      : undefined;
  const choices = useTemplateCreationOptions(scope);
  const offerings = scope ? (choices.data?.offerings ?? []) : [];
  const available = offerings.filter(
    (offering) => !assignments.some((assignment) => assignment.courseCode === offering.course.code),
  );
  const selectedTerm = context.data?.terms.find((term) => term.id === academicTermId);

  function clearCourses() {
    setAssignments([]);
    setCourseCode("");
    create.reset();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scope || create.isPending || choices.isPending || choices.isError || !assignments.length)
      return;
    create.mutate(
      { ...scope, groupNumber: groupNumber.trim(), assignments },
      { onSuccess: onCreated },
    );
  }
  return (
    <form
      className={`${glassPanel} p-5 sm:p-6`}
      onSubmit={submit}
      aria-labelledby="create-template-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/80 pb-4">
        <div>
          <h2 id="create-template-title" className="text-lg font-semibold tracking-tight">
            Create a standard schedule template
          </h2>
          <p className="mt-2 text-sm text-muted">
            Build a complete weekly schedule for normal students. A valid template is ready for
            group assignment after creation.
          </p>
        </div>
        <button
          className={glassButton}
          onClick={onCancel}
          type="button"
          disabled={create.isPending}
        >
          Cancel
        </button>
      </div>
      <QueryState
        pending={context.isPending}
        error={context.isError}
        retry={() => context.refetch()}
      />
      {context.data?.terms.length === 0 && (
        <p className="mt-4 text-sm text-muted">
          No academic terms are available. Ask an administrator to create a term first.
        </p>
      )}
      <fieldset
        className="mt-5 space-y-5 disabled:opacity-60"
        disabled={create.isPending || context.isPending || context.isError}
      >
        <legend className="sr-only">Template identity and course assignments</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-muted">
            Academic term
            <select
              className={fieldStyle}
              required
              value={academicTermId}
              onChange={(event) => {
                setAcademicTermId(event.target.value);
                clearCourses();
              }}
            >
              <option value="">Choose a term</option>
              {context.data?.terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name} · {term.academicYear}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted">
            Major
            <select
              className={fieldStyle}
              required
              value={major}
              onChange={(event) => {
                setMajor(event.target.value as typeof major);
                clearCourses();
              }}
            >
              <option value="">Choose a major</option>
              <option value="CS">Computer Science (CS)</option>
              <option value="DMET">Digital Media Engineering (DMET)</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-muted">
            Semester
            <select
              className={fieldStyle}
              required
              value={semester}
              onChange={(event) => {
                setSemester(event.target.value);
                clearCourses();
              }}
            >
              <option value="">Choose a semester</option>
              {Array.from({ length: 10 }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  Semester {index + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-muted">
            Study group
            <input
              className={fieldStyle}
              required
              maxLength={80}
              value={groupNumber}
              onChange={(event) => setGroupNumber(event.target.value)}
              placeholder="For example, 2"
            />
          </label>
        </div>
        <div className="rounded-2xl border border-white/80 bg-white/35 p-4 text-xs text-muted">
          {selectedTerm
            ? `${selectedTerm.name} · ${selectedTerm.academicYear}`
            : "Select an academic term, major and semester to see published courses."}{" "}
          · Weekly times use Africa/Cairo. Choose one group for every teaching component; all of its
          sessions are included.
        </div>
        {scope && (
          <QueryState
            pending={choices.isPending}
            error={choices.isError}
            retry={() => choices.refetch()}
          />
        )}
        {scope && choices.data && offerings.length === 0 && (
          <p className="text-sm text-muted">
            No published offerings are eligible for this major and semester.
          </p>
        )}
        {assignments.map((assignment, index) => {
          const offering = offerings.find(
            (candidate) => candidate.course.code === assignment.courseCode,
          );
          if (!offering) return null;
          return (
            <section
              className="rounded-2xl border border-white/90 bg-white/45 p-4"
              key={assignment.courseCode}
              aria-label={`${assignment.courseCode} assignment`}
            >
              <div className="flex justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold">{assignment.courseCode}</h3>
                  <p className="mt-1 text-xs text-muted">
                    {offering.course.name} · {offering.course.creditHours} credit hours
                  </p>
                </div>
                <button
                  className={glassButton}
                  type="button"
                  aria-label={`Remove ${assignment.courseCode}`}
                  onClick={() =>
                    setAssignments((current) => current.filter((_, row) => row !== index))
                  }
                >
                  Remove
                </button>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {templateComponents.map((component) => {
                  const groups = templateOfferingGroups(offering, component);
                  if (!groups.length) return null;
                  const selected =
                    groups.find(([, slots]) =>
                      slots.every((slot) => assignment.slotIds.includes(slot.id)),
                    )?.[0] ?? "";
                  return (
                    <label className="text-xs font-semibold capitalize text-muted" key={component}>
                      {component} group for {assignment.courseCode}
                      <select
                        className={fieldStyle}
                        required
                        value={selected}
                        onChange={(event) =>
                          setAssignments((current) =>
                            current.map((row, rowIndex) =>
                              rowIndex === index
                                ? selectTemplateOfferingGroup(
                                    row,
                                    offering,
                                    component,
                                    event.target.value,
                                  )
                                : row,
                            ),
                          )
                        }
                      >
                        <option value="">Choose a group</option>
                        {groups.map(([group, slots]) => (
                          <option key={group} value={group}>
                            Group {group} ·{" "}
                            {slots
                              .map(
                                (slot) =>
                                  `${templateDays[slot.day]} ${slot.startTime}–${slot.endTime} ${slot.room}`,
                              )
                              .join("; ")}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/80 bg-white/35 p-4">
          <label className="min-w-0 grow text-xs font-semibold text-muted">
            Published course
            <select
              className={fieldStyle}
              value={courseCode}
              disabled={!scope || choices.isPending || choices.isError}
              onChange={(event) => setCourseCode(event.target.value)}
            >
              <option value="">Choose a course to add</option>
              {available.map((offering) => (
                <option key={offering.id} value={offering.course.code}>
                  {offering.course.code} · {offering.course.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className={glassButton}
            disabled={!courseCode}
            onClick={() => {
              const offering = available.find((candidate) => candidate.course.code === courseCode);
              if (!offering) return;
              setAssignments((current) => [
                ...current,
                { courseCode, offeringRevision: offering.revision, slotIds: [] },
              ]);
              setCourseCode("");
            }}
            type="button"
          >
            Add course
          </button>
        </div>
        <div className="flex justify-end">
          <button
            className="rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white hover:bg-[#292b33] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={
              !scope ||
              !groupNumber.trim() ||
              choices.isPending ||
              choices.isError ||
              !assignments.length ||
              assignments.some((assignment) => !assignment.slotIds.length)
            }
            type="submit"
          >
            {create.isPending ? "Creating…" : "Create template"}
          </button>
        </div>
      </fieldset>
      {create.isError && (
        <p className="mt-4 text-sm font-medium text-red-700" role="alert">
          {create.error.message}
        </p>
      )}
    </form>
  );
}
