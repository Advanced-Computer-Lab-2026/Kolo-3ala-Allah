import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { QueryState } from "../../shared/ui/QueryState";
import {
  glassPanel,
  glassButton,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { useAccount } from "../accounts/session";
import {
  useStandardScheduleTemplates,
  useStandardTemplateOfferings,
  useUpdateStandardScheduleTemplate,
  type StandardScheduleTemplate,
} from "./queries";
import {
  offeringGroups,
  selectOfferingGroup,
  templateComponents,
  templateDays,
} from "./standard-template-form";

const fieldStyle =
  "mt-2 w-full rounded-xl border border-white bg-white/75 px-3 py-3 text-sm text-ink focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/20 disabled:opacity-60";

export function StandardScheduleTemplatesPage() {
  const account = useAccount();
  const isCoordinator = account.data?.role === "coordinator";
  const templates = useStandardScheduleTemplates(isCoordinator);
  const [selectedId, setSelectedId] = useState("");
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

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <header className={pageIntro}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Coordinator workspace
          </p>
          <h1 className={pageTitle}>Standard schedule templates</h1>
          <p className={pageSubtitle}>
            Choose published courses and teaching groups for normal students.
          </p>
        </div>
      </header>
      <section className={`${glassPanel} p-5 sm:p-6`} aria-labelledby="template-selection-title">
        <h2 id="template-selection-title" className="text-base font-semibold text-ink">
          Select a template
        </h2>
        <label className="mt-4 block text-xs font-semibold text-muted" htmlFor="standard-template">
          Academic term · Major · Semester · Study group
        </label>
        <select
          className={fieldStyle}
          disabled={templates.isPending || templates.isError || !templates.data?.length}
          id="standard-template"
          onChange={(event) => setSelectedId(event.target.value)}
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
      {selectedTemplate && (
        <TemplateEditor
          key={selectedTemplate.id}
          template={selectedTemplate}
          onReload={async () => {
            const result = await templates.refetch();
            const fresh = result.data?.find((candidate) => candidate.id === selectedTemplate.id);
            if (result.isError || !fresh)
              throw new Error("Could not reload this template. Please try again.");
            return fresh;
          }}
        />
      )}
    </div>
  );
}

function TemplateEditor({
  template,
  onReload,
}: {
  template: StandardScheduleTemplate;
  onReload: () => Promise<StandardScheduleTemplate>;
}) {
  const offerings = useStandardTemplateOfferings(template);
  const update = useUpdateStandardScheduleTemplate();
  const [savedTemplate, setSavedTemplate] = useState(template);
  const [assignments, setAssignments] = useState(template.assignments);
  const [notice, setNotice] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [isReloading, setIsReloading] = useState(false);
  const [reloadError, setReloadError] = useState("");
  const available =
    offerings.data?.filter(
      (offering) =>
        !assignments.some((assignment) => assignment.courseCode === offering.course.code),
    ) ?? [];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    update.mutate(
      {
        academicTermId: savedTemplate.academicTermId,
        major: savedTemplate.major,
        semester: savedTemplate.semester,
        groupNumber: savedTemplate.groupNumber,
        expectedUpdatedAt: savedTemplate.updatedAt,
        assignments,
      },
      {
        onSuccess: (result) => {
          setSavedTemplate(result);
          setAssignments(result.assignments);
          setNotice("Standard schedule template updated.");
        },
      },
    );
  }

  return (
    <form className={`${glassPanel} mt-6 p-5 sm:p-6`} onSubmit={submit}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/80 pb-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Edit course assignments</h2>
          <p className="mt-1 text-xs text-muted">
            {template.major} · Semester {template.semester} · Study group {template.groupNumber}
          </p>
          <p className="mt-2 text-xs text-muted">
            Choose a group for each teaching component. All sessions in that group are included.
            Times use Africa/Cairo.
          </p>
        </div>
        <span className="rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold text-muted">
          {savedTemplate.published ? "Published" : "Unpublished"}
        </span>
      </div>
      <QueryState
        pending={offerings.isPending}
        error={offerings.isError}
        retry={() => offerings.refetch()}
      />
      {offerings.data?.length === 0 && (
        <p className="mt-4 text-sm text-muted">
          No published offerings are eligible for this major and semester.
        </p>
      )}
      <fieldset
        className="mt-4 space-y-4 disabled:opacity-60"
        disabled={update.isPending || offerings.isPending || offerings.isError || isReloading}
      >
        <legend className="sr-only">Course and teaching group assignments</legend>
        {assignments.length === 0 && (
          <p className="rounded-xl bg-white/50 p-4 text-sm text-muted">
            Add a course to begin editing this template.
          </p>
        )}
        {assignments.map((assignment, index) => {
          const offering = offerings.data?.find(
            (candidate) => candidate.course.code === assignment.courseCode,
          );
          return (
            <section
              className="rounded-2xl border border-white/90 bg-white/45 p-4"
              key={assignment.courseCode}
              aria-label={`${assignment.courseCode} assignment`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold">{assignment.courseCode}</h3>
                  <p className="mt-1 text-xs text-muted">
                    {offering?.course.name ??
                      "This course is no longer available. Remove it or ask an administrator to publish its offering."}
                  </p>
                </div>
                <button
                  className={glassButton}
                  onClick={() => {
                    setNotice("");
                    setAssignments((current) => current.filter((_, row) => row !== index));
                  }}
                  type="button"
                  aria-label={`Remove ${assignment.courseCode}`}
                >
                  Remove
                </button>
              </div>
              {offering && (
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {templateComponents.map((component) => {
                    const groups = offeringGroups(offering, component);
                    if (!groups.length) return null;
                    const selectedGroup =
                      groups.find(([, slots]) =>
                        slots.every((slot) => assignment.slotIds.includes(slot.id)),
                      )?.[0] ?? "";
                    return (
                      <label
                        className="text-xs font-semibold capitalize text-muted"
                        key={component}
                      >
                        {component} group for {assignment.courseCode}
                        <select
                          className={fieldStyle}
                          value={selectedGroup}
                          required
                          onChange={(event) => {
                            setNotice("");
                            setAssignments((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index
                                  ? selectOfferingGroup(
                                      row,
                                      offering,
                                      component,
                                      event.target.value,
                                    )
                                  : row,
                              ),
                            );
                          }}
                        >
                          <option value="">Choose a group</option>
                          {groups.map(([groupNumber, slots]) => (
                            <option key={groupNumber} value={groupNumber}>
                              Group {groupNumber} ·{" "}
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
            </section>
          );
        })}
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/80 bg-white/35 p-4">
          <label className="min-w-0 grow text-xs font-semibold text-muted">
            Published course
            <select
              className={fieldStyle}
              value={courseCode}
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
              setNotice("");
            }}
            type="button"
          >
            Add course
          </button>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <button
            className={glassButton}
            type="button"
            onClick={async () => {
              setIsReloading(true);
              setReloadError("");
              try {
                const fresh = await onReload();
                setSavedTemplate(fresh);
                setAssignments(fresh.assignments);
                setNotice("");
                update.reset();
                await offerings.refetch();
              } catch (error) {
                setReloadError(
                  error instanceof Error ? error.message : "Could not reload this template.",
                );
              } finally {
                setIsReloading(false);
              }
            }}
          >
            Reload template
          </button>
          <button
            className="rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#292b33] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={
              !assignments.length || assignments.some((assignment) => !assignment.slotIds.length)
            }
            type="submit"
          >
            {update.isPending ? "Saving…" : "Save template"}
          </button>
        </div>
      </fieldset>
      {notice && (
        <p aria-live="polite" className="mt-4 text-sm font-medium text-emerald-700" role="status">
          {notice}
        </p>
      )}
      {update.isError && (
        <p className="mt-4 text-sm font-medium text-red-700" role="alert">
          {update.error.message}
        </p>
      )}
      {reloadError && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-700">
          {reloadError}
        </p>
      )}
    </form>
  );
}
