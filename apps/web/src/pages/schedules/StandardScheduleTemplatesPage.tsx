import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import { glassPanel, pageIntro, pageSubtitle, pageTitle } from "../../shared/ui/styles";
import { useAccount } from "../accounts/session";
import { CreateStandardTemplateForm } from "./components/CreateStandardTemplateForm";
import {
  useAssignStandardScheduleGroup,
  useScheduleStudents,
  useStandardScheduleTemplates,
  useUpdateStandardScheduleTemplate,
  type StandardScheduleTemplate,
} from "./queries";

type Assignment = StandardScheduleTemplate["assignments"][number];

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
    if (!selectedTemplate) return;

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
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Coordinator workspace
          </p>
          <h1 className={pageTitle}>Standard schedule templates</h1>
          <p className={pageSubtitle}>
            Create and manage standard schedules for a major, semester, and study group.
          </p>
        </div>
        {!isCreating && (
          <button
            className="rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white hover:bg-[#292b33]"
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
          <p className="mt-1 text-xs text-muted">
            Templates are identified by academic term, major, semester, and study group.
          </p>
          <label className="mt-4 block text-xs font-semibold text-ink" htmlFor="standard-template">
            Schedule template
          </label>
          <select
            className="mt-2 w-full max-w-2xl rounded-xl border border-white bg-white/75 px-4 py-3 text-sm text-ink focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20"
            disabled={templates.isPending || templates.isError || !templates.data?.length}
            id="standard-template"
            onChange={(event) => selectTemplate(event.target.value)}
            value={selectedId}
          >
            <option value="">Choose a schedule template</option>
            {templates.data?.map((template) => (
              <option key={template.id} value={template.id}>
                {template.academicTermId} · {template.major} · Semester {template.semester} · Group{" "}
                {template.groupNumber}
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
          <p className="mt-1 text-xs text-muted">
            {selectedTemplate.major} · Semester {selectedTemplate.semester} · Group{" "}
            {selectedTemplate.groupNumber} · {selectedTemplate.academicTermId}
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
                className="mt-2 w-full rounded-xl border border-white bg-white/75 px-4 py-3 text-sm text-ink focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20"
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
              className="rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white hover:bg-[#292b33] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={assignGroup.isPending || !assignmentStudentId}
              type="submit"
            >
              {assignGroup.isPending ? "Assigning…" : "Assign group"}
            </button>
          </form>
          {students.data?.length === 0 && (
            <p className="mt-3 text-sm text-muted">No students are available for assignment.</p>
          )}
          {assignGroup.isError && (
            <p className="mt-3 text-sm text-red-700" role="alert">
              {assignGroup.error.message}
            </p>
          )}
        </section>
      )}

      {!isCreating && selectedTemplate && (
        <form className={`${glassPanel} mt-6 p-5`} onSubmit={submit}>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/80 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Edit course assignments</h2>
              <p className="mt-1 text-xs text-muted">
                {selectedTemplate.major} · Semester {selectedTemplate.semester} · Study group{" "}
                {selectedTemplate.groupNumber} · {selectedTemplate.academicTermId}
              </p>
            </div>
            <span className="rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold text-muted">
              {selectedTemplate.published ? "Published" : "Unpublished"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {assignments.length === 0 && (
              <p className="rounded-xl bg-white/50 p-4 text-sm text-muted">
                This template has no course assignments yet.
              </p>
            )}
            {assignments.map((assignment, index) => (
              <fieldset
                className="grid gap-3 rounded-2xl border border-white/90 bg-white/45 p-4 md:grid-cols-[1fr_150px_1.4fr_auto] md:items-end"
                key={`${assignment.courseCode}-${index}`}
              >
                <legend className="sr-only">Course assignment {index + 1}</legend>
                <label className="block text-xs font-semibold text-muted">
                  Course code
                  <input
                    className="mt-1.5 w-full rounded-xl border border-white bg-white/80 px-3 py-2.5 text-sm text-ink"
                    onChange={(event) =>
                      updateAssignment(index, { courseCode: event.target.value })
                    }
                    required
                    value={assignment.courseCode}
                  />
                </label>
                <label className="block text-xs font-semibold text-muted">
                  Offering revision
                  <input
                    className="mt-1.5 w-full rounded-xl border border-white bg-white/80 px-3 py-2.5 text-sm text-ink"
                    min={1}
                    onChange={(event) =>
                      updateAssignment(index, { offeringRevision: Number(event.target.value) })
                    }
                    required
                    type="number"
                    value={assignment.offeringRevision}
                  />
                </label>
                <label className="block text-xs font-semibold text-muted">
                  Slot IDs, comma separated
                  <input
                    className="mt-1.5 w-full rounded-xl border border-white bg-white/80 px-3 py-2.5 text-sm text-ink"
                    onChange={(event) =>
                      updateAssignment(index, {
                        slotIds: event.target.value
                          .split(",")
                          .map((slotId) => slotId.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="lecture-1-1, tutorial-1-1"
                    value={assignment.slotIds.join(", ")}
                  />
                </label>
                <button
                  className="rounded-xl border border-white bg-white/70 px-3 py-2.5 text-xs font-semibold text-muted hover:bg-white hover:text-ink"
                  onClick={() =>
                    setAssignments((current) =>
                      current.filter((_, currentIndex) => currentIndex !== index),
                    )
                  }
                  type="button"
                >
                  Remove
                </button>
              </fieldset>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              className="rounded-xl border border-white bg-white/70 px-4 py-2.5 text-xs font-semibold text-ink hover:bg-white"
              onClick={() =>
                setAssignments((current) => [
                  ...current,
                  { courseCode: "", offeringRevision: 1, slotIds: [] },
                ])
              }
              type="button"
            >
              Add course assignment
            </button>
            <button
              className="rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#292b33] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={updateTemplate.isPending}
              type="submit"
            >
              {updateTemplate.isPending ? "Saving…" : "Save template"}
            </button>
          </div>
          {notice && (
            <p
              aria-live="polite"
              className="mt-4 text-sm font-medium text-emerald-700"
              role="status"
            >
              {notice}
            </p>
          )}
          {updateTemplate.isError && (
            <p className="mt-4 text-sm font-medium text-red-700" role="alert">
              {updateTemplate.error.message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
