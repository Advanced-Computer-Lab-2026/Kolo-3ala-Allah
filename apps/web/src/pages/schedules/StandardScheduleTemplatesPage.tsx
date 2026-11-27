import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { Icon } from "../../shared/ui/Icon";
import { QueryState } from "../../shared/ui/QueryState";
import {
  badge,
  pressable,
  glassPanel,
  glassButton,
  primaryButton,
  fieldInput,
  inputIcon,
  pageIntro,
  pageTitle,
  skeleton,
  softIcon,
  spinner,
} from "../../shared/ui/styles";
import { useAccount } from "../accounts/session";
import {
  templateComponents,
  templateDays,
  templateOfferingGroups,
  selectTemplateOfferingGroup,
  type TemplateOffering,
} from "./template-creation-form";
import { CreateStandardTemplateForm } from "./components/CreateStandardTemplateForm";
import {
  useAssignStandardScheduleGroup,
  useScheduleStudents,
  useStandardScheduleTemplates,
  useUpdateStandardScheduleTemplate,
  type StandardScheduleTemplate,
  useTemplateCreationOptions,
  type TemplateCreationScope,
} from "./queries";

type Assignment = StandardScheduleTemplate["assignments"][number];

function assignmentNeedsReview(assignment: Assignment, offering: TemplateOffering | undefined) {
  return (
    !offering ||
    assignment.offeringRevision !== offering.revision ||
    assignment.slotIds.some((id) => !offering.slots.some((slot) => slot.id === id))
  );
}

export function StandardScheduleTemplatesPage() {
  const account = useAccount();
  const isCoordinator = account.data?.role === "coordinator";
  const templates = useStandardScheduleTemplates(isCoordinator);
  const students = useScheduleStudents(isCoordinator);
  const updateTemplate = useUpdateStandardScheduleTemplate();
  const assignGroup = useAssignStandardScheduleGroup();
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState("");
  const [assignmentStudentId, setAssignmentStudentId] = useState("");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [notice, setNotice] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const selectedTemplate = templates.data?.find((template) => template.id === selectedId);
  const scope: TemplateCreationScope | undefined = selectedTemplate
    ? {
        academicTermId: selectedTemplate.academicTermId,
        major: selectedTemplate.major as TemplateCreationScope["major"],
        semester: selectedTemplate.semester,
      }
    : undefined;
  const choices = useTemplateCreationOptions(scope, isCoordinator);
  const offerings = scope ? (choices.data?.offerings ?? []) : [];
  const [courseCode, setCourseCode] = useState("");

  if (account.isPending || account.isError)
    return (
      <QueryState
        pending={account.isPending}
        error={account.isError}
        retry={() => account.refetch()}
      />
    );
  if (!isCoordinator) return <Navigate to="/" replace />;

  function selectTemplate(id: string) {
    setSelectedId(id);
    setNotice("");
    setCourseCode("");
    setAssignments(templates.data?.find((template) => template.id === id)?.assignments ?? []);
  }

  function updateAssignment(index: number, change: Partial<Assignment>) {
    setAssignments((current) =>
      current.map((assignment, currentIndex) =>
        currentIndex === index ? { ...assignment, ...change } : assignment,
      ),
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !selectedTemplate ||
      choices.isPending ||
      choices.isError ||
      assignments.some((assignment) =>
        assignmentNeedsReview(
          assignment,
          offerings.find((offering) => offering.course.code === assignment.courseCode),
        ),
      )
    )
      return;

    setNotice("");
    updateTemplate.mutate(
      {
        academicTermId: selectedTemplate.academicTermId,
        major: selectedTemplate.major,
        semester: selectedTemplate.semester,
        groupNumber: selectedTemplate.groupNumber,
        assignments,
      },
      {
        onSuccess: () => setNotice("Standard schedule template updated."),
      },
    );
  }

  function submitGroupAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTemplate || !assignmentStudentId) return;
    setNotice("");
    assignGroup.mutate(
      {
        studentUserId: assignmentStudentId,
        academicTermId: selectedTemplate.academicTermId,
        groupNumber: selectedTemplate.groupNumber,
      },
      { onSuccess: () => setNotice("Student schedule group assigned successfully.") },
    );
  }

  const termName = (id: string) =>
    choices.data?.terms.find((term) => term.id === id)?.name ?? "Academic term";
  const filterWords = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const templateCount = templates.data?.length ?? 0;
  const visibleTemplates =
    templates.data?.filter((template) => {
      const text =
        `${termName(template.academicTermId)} ${template.major} semester ${template.semester} group ${template.groupNumber}`.toLowerCase();
      return filterWords.every((word) => text.includes(word));
    }) ?? [];
  const publishedBadge = (published: boolean) => (
    <span className={`shrink-0 ${published ? badge.success : badge.neutral}`}>
      {published ? "Published" : "Unpublished"}
    </span>
  );

  return (
    <div className="mx-auto w-full max-w-[1280px]">
      <header className={pageIntro}>
        <div>
          <h1 className={pageTitle}>Schedule templates</h1>
        </div>
        {!isCreating && (
          <button
            className={primaryButton}
            type="button"
            onClick={() => {
              setIsCreating(true);
              setNotice("");
            }}
          >
            Create template
          </button>
        )}
      </header>

      {isCreating && (
        <CreateStandardTemplateForm
          onCancel={() => setIsCreating(false)}
          onCreated={(created) => {
            setSelectedId(created.id);
            setAssignments(created.assignments);
            setFilter("");
            setNotice("Standard schedule template created. Ready for group assignment.");
            setIsCreating(false);
          }}
        />
      )}

      {!isCreating && (
        <div className="grid gap-6 lg:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)] lg:items-start">
          <section
            className={`${glassPanel} flex min-w-0 flex-col lg:sticky lg:top-6`}
            aria-labelledby="template-selection-title"
          >
            <div className="border-b border-line p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="template-selection-title" className="text-sm font-semibold text-ink">
                  Select a template
                </h2>
                {templateCount > 0 && (
                  <p className="text-xs text-muted tabular-nums">
                    {visibleTemplates.length === templateCount
                      ? `${templateCount} ${templateCount === 1 ? "template" : "templates"}`
                      : `${visibleTemplates.length} of ${templateCount}`}
                  </p>
                )}
              </div>
              <label
                className="mt-3 block text-xs font-semibold text-ink"
                htmlFor="standard-template-filter"
              >
                Filter templates
              </label>
              <div className="group relative mt-2 flex min-w-0 items-center">
                <span className={inputIcon}>
                  <Icon name="search" className="size-4" />
                </span>
                <input
                  className={`${fieldInput} pl-9`}
                  disabled={templates.isPending || templates.isError || templateCount === 0}
                  id="standard-template-filter"
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="Term, major, semester or group"
                  type="search"
                  value={filter}
                />
              </div>
            </div>

            {templates.isPending && (
              <div className="space-y-1 p-2" aria-hidden="true">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="space-y-2 px-3 py-3">
                    <div className={`${skeleton} h-3.5 w-2/3`} />
                    <div className={`${skeleton} h-3 w-1/3`} />
                  </div>
                ))}
              </div>
            )}
            {(templates.isPending || templates.isError) && (
              <div className="px-4 pb-4">
                <QueryState
                  variant="compact"
                  pending={templates.isPending}
                  pendingMessage="Loading schedule templates…"
                  error={templates.isError}
                  errorMessage="We couldn’t load the schedule templates."
                  retry={() => templates.refetch()}
                />
              </div>
            )}
            {templates.isSuccess && templateCount === 0 && (
              <p className="p-4 text-sm text-muted">
                No standard schedule templates are available.
              </p>
            )}
            {templateCount > 0 && visibleTemplates.length === 0 && (
              <div className="p-4 text-sm text-muted" role="status">
                <p className="break-words">No templates match “{filter.trim()}”.</p>
                <button
                  className={`${glassButton} mt-3`}
                  type="button"
                  onClick={() => setFilter("")}
                >
                  Clear filter
                </button>
              </div>
            )}
            {visibleTemplates.length > 0 && (
              <ul
                aria-label="Schedule templates"
                className="max-h-[22rem] space-y-1 overflow-y-auto overscroll-y-contain p-2 lg:max-h-[calc(100dvh-16rem)]"
              >
                {visibleTemplates.map((template) => {
                  const isSelected = template.id === selectedId;
                  return (
                    <li key={template.id}>
                      <button
                        aria-pressed={isSelected}
                        className={`flex min-h-11 w-full cursor-pointer items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-[background-color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          isSelected
                            ? "bg-wash shadow-[inset_3px_0_0_0_var(--color-accent)]"
                            : "shadow-[inset_0_0_0_0_var(--color-accent)] hover:bg-surface hover:shadow-[inset_3px_0_0_0_var(--color-accent)]"
                        }`}
                        type="button"
                        onClick={() => selectTemplate(template.id)}
                      >
                        <span className="min-w-0">
                          <span
                            className={`block text-sm font-semibold break-words transition-colors duration-150 ${
                              isSelected ? "text-secondary" : "text-ink"
                            }`}
                          >
                            {template.major} · Semester {template.semester} · Group{" "}
                            {template.groupNumber}
                          </span>
                          <span className="mt-0.5 block text-xs break-words text-muted">
                            {termName(template.academicTermId)}
                          </span>
                        </span>
                        <span className="mt-0.5">{publishedBadge(template.published)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="min-w-0">
            {!selectedTemplate && (
              <section
                className={`${glassPanel} flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center lg:min-h-80`}
                aria-labelledby="template-detail-empty-title"
              >
                <span className={softIcon} aria-hidden="true">
                  <Icon name="layers" />
                </span>
                <h2 id="template-detail-empty-title" className="text-sm font-semibold text-ink">
                  No template selected
                </h2>
                <p className="max-w-sm text-sm text-muted">
                  {templates.isSuccess && templateCount === 0
                    ? "Create a template to choose the course groups for a study group."
                    : "Choose a template to assign normal students to its study group and edit its course groups."}
                </p>
              </section>
            )}

            {selectedTemplate && (
              <div key={selectedTemplate.id} className="space-y-6 motion-safe:animate-fade-in">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold break-words text-ink">
                      {selectedTemplate.major} · Semester {selectedTemplate.semester} · Study group{" "}
                      {selectedTemplate.groupNumber}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {termName(selectedTemplate.academicTermId)}
                    </p>
                  </div>
                  {publishedBadge(selectedTemplate.published)}
                </div>

                <section className={`${glassPanel} p-5`} aria-labelledby="group-assignment-title">
                  <h3 id="group-assignment-title" className="text-sm font-semibold text-ink">
                    Assign a normal student to this group
                  </h3>
                  {(students.isPending || students.isError) && (
                    <div className="mt-3">
                      <QueryState
                        variant="compact"
                        pending={students.isPending}
                        pendingMessage="Loading students…"
                        error={students.isError}
                        errorMessage="We couldn’t load the students."
                        retry={() => students.refetch()}
                      />
                    </div>
                  )}
                  <form
                    className="mt-4 flex flex-wrap items-end gap-3"
                    onSubmit={submitGroupAssignment}
                  >
                    <label
                      className="block min-w-0 flex-[1_1_16rem] text-xs font-semibold text-ink"
                      htmlFor="schedule-assignment-student"
                    >
                      Normal student
                      <select
                        className={`${fieldInput} mt-2`}
                        disabled={
                          students.isPending ||
                          students.isError ||
                          !students.data?.some(
                            (student) => student.studentType === "normal-student",
                          )
                        }
                        id="schedule-assignment-student"
                        onChange={(event) => setAssignmentStudentId(event.target.value)}
                        required
                        value={assignmentStudentId}
                      >
                        <option value="">Choose a normal student</option>
                        {students.data
                          ?.filter((student) => student.studentType === "normal-student")
                          .map((student) => (
                            <option key={student.id} value={student.id}>
                              {student.fullName} · {student.studentId ?? student.id}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      className={primaryButton}
                      disabled={assignGroup.isPending || !assignmentStudentId}
                      type="submit"
                    >
                      {assignGroup.isPending && <span aria-hidden="true" className={spinner} />}
                      {assignGroup.isPending ? "Assigning…" : "Assign group"}
                    </button>
                  </form>
                  {students.data?.length === 0 && (
                    <p className="mt-3 text-sm text-muted">
                      No students are available for assignment.
                    </p>
                  )}
                  {assignGroup.isError && (
                    <p className="mt-3 text-sm text-red-700 motion-safe:animate-rise" role="alert">
                      {assignGroup.error.message}
                    </p>
                  )}
                </section>

                <form
                  className={`${glassPanel} @container p-5`}
                  aria-labelledby="course-assignments-title"
                  onSubmit={submit}
                >
                  <div className="border-b border-line pb-4">
                    <h3 id="course-assignments-title" className="text-sm font-semibold text-ink">
                      Edit course assignments
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Choose a group for each teaching component. All sessions in that group are
                      included.
                    </p>
                  </div>

                  {(choices.isPending || choices.isError) && (
                    <div className="mt-4">
                      <QueryState
                        variant="compact"
                        pending={choices.isPending}
                        pendingMessage="Loading published offerings…"
                        error={choices.isError}
                        errorMessage="We couldn’t load the published offerings."
                        retry={() => choices.refetch()}
                      />
                    </div>
                  )}
                  <div className="mt-4 space-y-4">
                    {assignments.length === 0 && (
                      <p className="text-sm text-muted">
                        This template has no course assignments yet.
                      </p>
                    )}
                    {assignments.map((assignment, index) => {
                      const offering = offerings.find(
                        (item) => item.course.code === assignment.courseCode,
                      );
                      const needsReview = assignmentNeedsReview(assignment, offering);
                      return (
                        <fieldset
                          className="min-w-0 border-t border-line pt-4 first:border-t-0 first:pt-0"
                          key={`${assignment.courseCode}-${index}`}
                        >
                          <legend className="font-semibold text-ink">
                            {assignment.courseCode}
                          </legend>
                          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                            <div className="min-w-0 flex-[1_1_12rem]">
                              {offering ? (
                                <p className="text-sm text-muted">
                                  {offering.course.name} · {offering.course.creditHours} credit
                                  hours
                                </p>
                              ) : (
                                !choices.isPending &&
                                !choices.isError && (
                                  <p className="text-sm text-red-700">
                                    This course is no longer an eligible published offering. Remove
                                    it before saving.
                                  </p>
                                )
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${assignment.courseCode}`}
                              className={glassButton}
                              onClick={() =>
                                setAssignments((current) =>
                                  current.filter((_, row) => row !== index),
                                )
                              }
                            >
                              Remove
                            </button>
                          </div>
                          {offering && needsReview && (
                            <div
                              className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
                              role="alert"
                            >
                              This offering has changed. Review and choose each group again before
                              saving.
                              <button
                                type="button"
                                className={`${pressable} ml-2 min-h-11 cursor-pointer font-semibold underline`}
                                onClick={() =>
                                  updateAssignment(index, {
                                    offeringRevision: offering.revision,
                                    slotIds: [],
                                  })
                                }
                              >
                                Review {assignment.courseCode}
                              </button>
                            </div>
                          )}
                          {offering && (
                            <div className="mt-3 grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
                              {templateComponents.map((component) => {
                                const groups = templateOfferingGroups(offering, component);
                                if (!groups.length) return null;
                                const selected =
                                  groups.find(([, slots]) =>
                                    slots.every((slot) => assignment.slotIds.includes(slot.id)),
                                  )?.[0] ?? "";
                                return (
                                  <label
                                    key={component}
                                    className="min-w-0 text-sm font-semibold capitalize text-muted"
                                  >
                                    {component} group for {assignment.courseCode}
                                    <select
                                      required
                                      disabled={needsReview}
                                      value={selected}
                                      className={`${fieldInput} mt-2`}
                                      onChange={(event) =>
                                        updateAssignment(
                                          index,
                                          selectTemplateOfferingGroup(
                                            assignment,
                                            offering,
                                            component,
                                            event.target.value,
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
                          )}
                        </fieldset>
                      );
                    })}
                  </div>
                  <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                    <label className="min-w-0 flex-[1_1_16rem] text-sm font-semibold text-muted">
                      Published course
                      <select
                        value={courseCode}
                        onChange={(event) => setCourseCode(event.target.value)}
                        disabled={choices.isPending || choices.isError}
                        className={`${fieldInput} mt-2`}
                      >
                        <option value="">Choose a course to add</option>
                        {offerings
                          .filter(
                            (offering) =>
                              !assignments.some((row) => row.courseCode === offering.course.code),
                          )
                          .map((offering) => (
                            <option key={offering.id} value={offering.course.code}>
                              {offering.course.code} · {offering.course.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={!courseCode}
                      className={glassButton}
                      onClick={() => {
                        const offering = offerings.find((item) => item.course.code === courseCode);
                        if (!offering) return;
                        setAssignments((current) => [
                          ...current,
                          { courseCode, offeringRevision: offering.revision, slotIds: [] },
                        ]);
                        setCourseCode("");
                      }}
                    >
                      Add course
                    </button>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
                    <button
                      className={primaryButton}
                      disabled={
                        updateTemplate.isPending ||
                        choices.isPending ||
                        choices.isError ||
                        assignments.some((assignment) =>
                          assignmentNeedsReview(
                            assignment,
                            offerings.find(
                              (offering) => offering.course.code === assignment.courseCode,
                            ),
                          ),
                        )
                      }
                      type="submit"
                    >
                      {updateTemplate.isPending && <span aria-hidden="true" className={spinner} />}
                      {updateTemplate.isPending ? "Saving…" : "Save template"}
                    </button>
                  </div>
                  {notice && (
                    <p
                      aria-live="polite"
                      className="mt-4 text-sm font-medium text-emerald-700 motion-safe:animate-rise"
                      role="status"
                    >
                      {notice}
                    </p>
                  )}
                  {updateTemplate.isError && (
                    <p
                      className="mt-4 text-sm font-medium text-red-700 motion-safe:animate-rise"
                      role="alert"
                    >
                      {updateTemplate.error.message}
                    </p>
                  )}
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
