import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import {
  badge,
  pressable,
  glassPanel,
  glassButton,
  primaryButton,
  fieldInput,
  pageIntro,
  pageTitle,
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

  return (
    <div className="mx-auto w-full max-w-[1200px]">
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
            setNotice("Standard schedule template created. Ready for group assignment.");
            setIsCreating(false);
          }}
        />
      )}

      {!isCreating && (
        <section className={`${glassPanel} p-5`} aria-labelledby="template-selection-title">
          <h2 id="template-selection-title" className="text-sm font-semibold text-ink">
            Select a template
          </h2>
          <p className="mt-1 text-sm text-muted">
            Templates are identified by academic term, major, semester, and study group.
          </p>
          <label className="mt-4 block text-xs font-semibold text-ink" htmlFor="standard-template">
            Schedule template
          </label>
          <select
            className={`${fieldInput} mt-2 max-w-2xl`}
            disabled={templates.isPending || templates.isError || !templates.data?.length}
            id="standard-template"
            onChange={(event) => selectTemplate(event.target.value)}
            value={selectedId}
          >
            <option value="">Choose a schedule template</option>
            {templates.data?.map((template) => (
              <option key={template.id} value={template.id}>
                {choices.data?.terms.find((term) => term.id === template.academicTermId)?.name ??
                  "Academic term"}{" "}
                · {template.major} · Semester {template.semester} · Group {template.groupNumber}
              </option>
            ))}
          </select>
          <QueryState
            pending={templates.isPending}
            error={templates.isError}
            retry={() => templates.refetch()}
          />
          {templates.data?.length === 0 && (
            <p className="mt-3 text-sm text-muted">No standard schedule templates are available.</p>
          )}
        </section>
      )}

      {!isCreating && selectedTemplate && (
        <section className={`${glassPanel} mt-6 p-5`} aria-labelledby="group-assignment-title">
          <h2 id="group-assignment-title" className="text-sm font-semibold text-ink">
            Assign a normal student to this group
          </h2>
          <p className="mt-1 text-sm text-muted">
            {selectedTemplate.major} · Semester {selectedTemplate.semester} · Group{" "}
            {selectedTemplate.groupNumber} ·{" "}
            {choices.data?.terms.find((term) => term.id === selectedTemplate.academicTermId)
              ?.name ?? "Academic term"}
          </p>
          <QueryState
            pending={students.isPending}
            error={students.isError}
            retry={() => students.refetch()}
          />
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={submitGroupAssignment}>
            <label
              className="block min-w-64 flex-1 text-xs font-semibold text-ink"
              htmlFor="schedule-assignment-student"
            >
              Normal student
              <select
                className={`${fieldInput} mt-2`}
                disabled={
                  students.isPending ||
                  students.isError ||
                  !students.data?.some((student) => student.studentType === "normal-student")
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
            <p className="mt-3 text-sm text-muted">No students are available for assignment.</p>
          )}
          {assignGroup.isError && (
            <p className="mt-3 text-sm text-red-700 motion-safe:animate-rise" role="alert">
              {assignGroup.error.message}
            </p>
          )}
        </section>
      )}

      {!isCreating && selectedTemplate && (
        <form className={`${glassPanel} mt-6 p-5`} onSubmit={submit}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Edit course assignments</h2>
              <p className="mt-1 text-sm text-muted">
                {selectedTemplate.major} · Semester {selectedTemplate.semester} · Study group{" "}
                {selectedTemplate.groupNumber} ·{" "}
                {choices.data?.terms.find((term) => term.id === selectedTemplate.academicTermId)
                  ?.name ?? "Academic term"}
              </p>
            </div>
            <span className={selectedTemplate.published ? badge.success : badge.neutral}>
              {selectedTemplate.published ? "Published" : "Unpublished"}
            </span>
          </div>

          <QueryState
            pending={choices.isPending}
            error={choices.isError}
            retry={() => choices.refetch()}
          />
          <p className="mt-4 text-sm text-muted">
            Choose a group for each teaching component. All sessions in that group are included.
          </p>
          <div className="mt-4 space-y-3">
            {assignments.length === 0 && (
              <p className="text-sm text-muted">This template has no course assignments yet.</p>
            )}
            {assignments.map((assignment, index) => {
              const offering = offerings.find((item) => item.course.code === assignment.courseCode);
              const needsReview = assignmentNeedsReview(assignment, offering);
              return (
                <fieldset
                  className="border-t border-line pt-4 first:border-t-0 first:pt-0"
                  key={`${assignment.courseCode}-${index}`}
                >
                  <legend className="font-semibold text-ink">{assignment.courseCode}</legend>
                  {offering ? (
                    <>
                      <p className="text-sm text-muted">
                        {offering.course.name} · {offering.course.creditHours} credit hours
                      </p>
                      {needsReview && (
                        <div
                          className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
                          role="alert"
                        >
                          This offering has changed. Review and choose each group again before
                          saving.
                          <button
                            type="button"
                            className={`${pressable} ml-2 font-semibold underline`}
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
                      <div className="mt-3 grid gap-3 md:grid-cols-3">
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
                              className="text-sm font-semibold capitalize text-muted"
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
                    </>
                  ) : (
                    !choices.isPending &&
                    !choices.isError && (
                      <p className="text-sm text-red-700">
                        This course is no longer an eligible published offering. Remove it before
                        saving.
                      </p>
                    )
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${assignment.courseCode}`}
                    className={`${glassButton} mt-3`}
                    onClick={() =>
                      setAssignments((current) => current.filter((_, row) => row !== index))
                    }
                  >
                    Remove
                  </button>
                </fieldset>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-sm font-semibold text-muted">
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              className={primaryButton}
              disabled={
                updateTemplate.isPending ||
                choices.isPending ||
                choices.isError ||
                assignments.some((assignment) =>
                  assignmentNeedsReview(
                    assignment,
                    offerings.find((offering) => offering.course.code === assignment.courseCode),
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
      )}
    </div>
  );
}
