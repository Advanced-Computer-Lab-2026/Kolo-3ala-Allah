import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { canCreateTerms } from "../terms/term-form";
import { useTerms } from "../terms/queries";
import { humanize } from "../../shared/ui/labels";
import { QueryState } from "../../shared/ui/QueryState";
import { notify } from "../../shared/ui/messages";
import {
  detailLabel,
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { CreateOfferingForm } from "./components/CreateOfferingForm";
import { offeringFormToBody, offeringToForm, type SlotForm } from "./offering-edit";
import { dayNames, eligibleMajors, eligibleSemesters } from "./offering-form";
import { publicationAction, publicationStatusLabel } from "./offering-publication";
import {
  useDeleteOffering,
  useDeleteOfferingSlot,
  useOfferingDetail,
  useOfferings,
  useSetOfferingPublication,
  useUpdateOffering,
  type OfferingDetail,
  type UpdateOfferingBody,
} from "./queries";

const components = ["lecture", "tutorial", "lab"] as const;
const labelClass = "mb-2 block text-xs font-semibold";
const inputClass =
  "w-full rounded-xl border border-white bg-white/75 px-3 py-2.5 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:opacity-55";
type OfferingFeedback = { kind: "error" | "info"; text: string };

function CapacityMeter({
  assignedStudentCount,
  maximumCapacity,
  remainingCapacity,
}: {
  assignedStudentCount: number;
  maximumCapacity: number;
  remainingCapacity: number;
}) {
  const percent =
    maximumCapacity > 0 ? Math.min(100, (assignedStudentCount / maximumCapacity) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-muted">
        <span>
          {assignedStudentCount}/{maximumCapacity} assigned
        </span>
        <span>{remainingCapacity} remaining</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/75">
        <span
          className="block h-full rounded-full bg-ink"
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function DetailStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-white/80 bg-white/60 p-4">
      <span className={detailLabel}>{label}</span>
      <strong className="text-sm font-semibold">{value}</strong>
    </div>
  );
}

function OfferingDetailView({
  offering,
  saving,
  deleting,
  publishing,
  feedback,
  onFeedback,
  onSave,
  onDeleteOffering,
  onDeleteSlot,
  onChangePublication,
}: {
  offering: OfferingDetail;
  saving: boolean;
  deleting: boolean;
  publishing: boolean;
  feedback: OfferingFeedback | null;
  onFeedback: (feedback: OfferingFeedback | null) => void;
  onSave: (body: UpdateOfferingBody, afterSave: (updated: OfferingDetail) => void) => void;
  onDeleteOffering: () => void;
  onDeleteSlot: (slotId: string) => void;
  onChangePublication: (published: boolean) => void;
}) {
  const publication = publicationAction(offering.published);
  const [values, setValues] = useState(() => offeringToForm(offering));
  const [isEditing, setIsEditing] = useState(false);
  const [editBaseline, setEditBaseline] = useState(offering);

  useEffect(() => {
    if (!isEditing) setValues(offeringToForm(offering));
  }, [offering, isEditing]);

  function updateSlot(index: number, slot: Partial<SlotForm>) {
    setValues((current) => ({
      ...current,
      slots: current.slots.map((currentSlot, currentIndex) =>
        currentIndex === index ? { ...currentSlot, ...slot } : currentSlot,
      ),
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    onFeedback(null);
    const result = offeringFormToBody(values, editBaseline);
    if ("error" in result) {
      onFeedback({ kind: "error", text: result.error });
      return;
    }
    if (!event.currentTarget.checkValidity()) {
      const invalid = event.currentTarget.querySelector<HTMLInputElement | HTMLSelectElement>(
        "input:invalid, select:invalid, textarea:invalid",
      );
      const label = invalid?.labels?.[0]?.textContent?.trim();
      const message = invalid
        ? `${label ? `${label}: ` : ""}${invalid.validationMessage}`
        : "Please check the offering fields.";
      onFeedback({ kind: "error", text: message });
      invalid?.focus();
      return;
    }
    if (!result.body) {
      onFeedback({ kind: "info", text: "No changes to save." });
      notify.info("No changes to save.");
      setValues(offeringToForm(offering));
      setIsEditing(false);
      return;
    }
    onSave(result.body, (updated) => {
      setValues(offeringToForm(updated));
      setIsEditing(false);
    });
  }

  return (
    <form
      className={`${glassPanel} min-w-0 p-6`}
      aria-labelledby="offering-detail-heading"
      onSubmit={submit}
      noValidate
    >
      <div className="mb-6 flex items-start justify-between gap-5 max-[760px]:flex-col">
        <div>
          <p className={eyebrow}>Offering detail</p>
          <h2 id="offering-detail-heading" className="text-2xl font-semibold tracking-[-0.03em]">
            {offering.course.code}
          </h2>
          <p className="text-sm text-muted">{offering.course.name}</p>
          <p className="mt-2 text-xs text-muted">
            {offering.academicTerm?.name} · {offering.academicTerm?.academicYear}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white bg-white/70 px-3 py-1.5 text-[11px] font-semibold">
            {publicationStatusLabel(offering.published)}
          </span>
          {!isEditing && (
            <>
              <button
                type="button"
                className={glassButton}
                disabled={publishing || deleting}
                aria-busy={publishing}
                aria-label={`${publication.label} ${offering.course.code}`}
                onClick={() => onChangePublication(publication.nextPublished)}
              >
                {publishing ? publication.pendingLabel : publication.label}
              </button>
              <button
                type="button"
                className={glassButton}
                disabled={deleting || publishing}
                onClick={() => {
                  onFeedback(null);
                  setEditBaseline(offering);
                  setValues(offeringToForm(offering));
                  setIsEditing(true);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={glassButton}
                disabled={deleting || publishing}
                title={
                  offering.assignedStudentCount > 0
                    ? "Move or remove student assignments before deleting this offering."
                    : "Delete offering"
                }
                onClick={onDeleteOffering}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailStat label="Faculty" value={offering.course.faculty ?? "Unknown"} />
        <DetailStat
          label="Course type"
          value={offering.course.courseType ? humanize(offering.course.courseType) : "Unknown"}
        />
        <DetailStat label="Credit hours" value={offering.course.creditHours ?? "Unknown"} />
        <DetailStat label="Revision" value={offering.revision} />
      </div>

      <div className="mb-6 rounded-2xl border border-white/80 bg-white/55 p-4">
        <span className={detailLabel}>Slot places (all sessions)</span>
        <CapacityMeter
          assignedStudentCount={offering.assignedStudentCount}
          maximumCapacity={offering.maximumCapacity}
          remainingCapacity={offering.remainingCapacity}
        />
      </div>
      {feedback && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-sm ${
            feedback.kind === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-white bg-white/70 text-muted"
          }`}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </div>
      )}

      {isEditing && (
        <label className="mb-6 flex w-fit items-center gap-2 rounded-full border border-white bg-white/70 px-3 py-1.5 text-[11px] font-semibold">
          <input
            type="checkbox"
            className="size-3.5 accent-ink"
            checked={values.published}
            disabled={saving}
            onChange={(event) =>
              setValues((current) => ({ ...current, published: event.target.checked }))
            }
          />
          Published
        </label>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {isEditing ? (
          <>
            <div>
              <label className={eyebrow} htmlFor="edit-offering-instructors">
                Instructors (one per line)
              </label>
              <textarea
                id="edit-offering-instructors"
                className={`${inputClass} min-h-28 resize-y`}
                value={values.instructors}
                disabled={saving}
                onChange={(event) =>
                  setValues((current) => ({ ...current, instructors: event.target.value }))
                }
              />
            </div>
            <div>
              <fieldset disabled={saving}>
                <legend className={eyebrow}>Eligible groups</legend>
                {[
                  ...new Set([
                    ...eligibleMajors,
                    ...values.eligibleGroups.map((group) => group.major),
                  ]),
                ].map((major) => (
                  <div key={major} className="mb-3">
                    <p className={labelClass}>{major}</p>
                    <div className="flex flex-wrap gap-2">
                      {eligibleSemesters.map((semester) => (
                        <label key={semester} className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            aria-label={`${major} semester ${semester}`}
                            checked={values.eligibleGroups.some(
                              (group) => group.major === major && group.semester === semester,
                            )}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              setValues((current) => ({
                                ...current,
                                eligibleGroups: checked
                                  ? [...current.eligibleGroups, { major, semester }]
                                  : current.eligibleGroups.filter(
                                      (group) =>
                                        group.major !== major || group.semester !== semester,
                                    ),
                              }));
                            }}
                          />
                          {semester}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </fieldset>
            </div>
          </>
        ) : (
          <>
            <div>
              <h3 className={eyebrow}>Instructors</h3>
              {offering.instructors.length > 0 ? (
                <ul className="grid gap-2">
                  {offering.instructors.map((instructor) => (
                    <li key={instructor} className="rounded-xl bg-white/55 px-3 py-2 text-sm">
                      {instructor}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">No instructors assigned.</p>
              )}
            </div>
            <div>
              <h3 className={eyebrow}>Eligible groups</h3>
              {offering.eligibleGroups.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {offering.eligibleGroups.map((group) => (
                    <li
                      key={`${group.major}-${group.semester}`}
                      className="rounded-xl bg-white/55 px-3 py-2 text-xs font-semibold"
                    >
                      {group.major} · Semester {group.semester}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">No eligible groups configured.</p>
              )}
            </div>
          </>
        )}
      </div>

      <h3 className={eyebrow}>Slots</h3>
      {values.slots.length === 0 ? (
        <p className="text-xs text-muted">No slots configured for this offering.</p>
      ) : (
        <div className="grid gap-3">
          {values.slots.map((slot, index) => {
            const original = offering.slots.find((item) => item.id === slot.id);
            const assigned = original?.assignedStudentCount ?? 0;
            return (
              <article key={slot.id} className="rounded-2xl border border-white/80 bg-white/60 p-4">
                <div className="mb-3 flex items-start justify-between gap-4 max-[650px]:flex-col">
                  <div>
                    <h4 className="text-sm font-semibold">
                      {humanize(slot.component)} · Group {slot.groupNumber} · Session{" "}
                      {slot.sessionNumber}
                    </h4>
                    <p className="text-xs text-muted">{assigned} assigned students</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">
                      {slot.maximumCapacity - assigned} remaining
                    </span>
                    {!isEditing && (
                      <button
                        type="button"
                        className={glassButton}
                        disabled={deleting}
                        title={
                          assigned > 0
                            ? "Move or remove student assignments before deleting this slot."
                            : "Delete slot"
                        }
                        onClick={() => onDeleteSlot(slot.id)}
                      >
                        Delete slot
                      </button>
                    )}
                  </div>
                </div>
                {isEditing ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-component`}>
                        Component
                      </label>
                      <select
                        id={`slot-${slot.id}-component`}
                        className={inputClass}
                        value={slot.component}
                        disabled={saving}
                        onChange={(event) =>
                          updateSlot(index, {
                            component: event.target.value as SlotForm["component"],
                          })
                        }
                      >
                        {components.map((component) => (
                          <option key={component} value={component}>
                            {humanize(component)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-group`}>
                        Group
                      </label>
                      <input
                        id={`slot-${slot.id}-group`}
                        className={inputClass}
                        required
                        value={slot.groupNumber}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { groupNumber: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-session`}>
                        Session
                      </label>
                      <input
                        id={`slot-${slot.id}-session`}
                        className={inputClass}
                        type="number"
                        min={1}
                        required
                        value={slot.sessionNumber}
                        disabled={saving}
                        onChange={(event) =>
                          updateSlot(index, { sessionNumber: Number(event.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-day`}>
                        Day
                      </label>
                      <select
                        id={`slot-${slot.id}-day`}
                        className={inputClass}
                        value={slot.day}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { day: Number(event.target.value) })}
                      >
                        {dayNames.map((day, dayIndex) => (
                          <option key={day} value={dayIndex}>
                            {day}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-start`}>
                        Start
                      </label>
                      <input
                        id={`slot-${slot.id}-start`}
                        className={inputClass}
                        type="time"
                        required
                        value={slot.startTime}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { startTime: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-end`}>
                        End
                      </label>
                      <input
                        id={`slot-${slot.id}-end`}
                        className={inputClass}
                        type="time"
                        required
                        value={slot.endTime}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { endTime: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-room`}>
                        Room
                      </label>
                      <input
                        id={`slot-${slot.id}-room`}
                        className={inputClass}
                        required
                        value={slot.room}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { room: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`slot-${slot.id}-capacity`}>
                        Capacity
                      </label>
                      <input
                        id={`slot-${slot.id}-capacity`}
                        className={inputClass}
                        type="number"
                        min={Math.max(1, assigned)}
                        required
                        value={slot.maximumCapacity}
                        disabled={saving}
                        onChange={(event) =>
                          updateSlot(index, { maximumCapacity: Number(event.target.value) })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <label className={labelClass} htmlFor={`slot-${slot.id}-instructor`}>
                        Slot instructor
                      </label>
                      <input
                        id={`slot-${slot.id}-instructor`}
                        className={inputClass}
                        value={slot.instructor}
                        disabled={saving}
                        onChange={(event) => updateSlot(index, { instructor: event.target.value })}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mb-3 text-xs text-muted">
                      {dayNames[original?.day ?? slot.day]} ·{" "}
                      {original?.startTime ?? slot.startTime}–{original?.endTime ?? slot.endTime} ·{" "}
                      {original?.room ?? slot.room}
                    </p>
                    <p className="mb-3 text-xs text-muted">
                      {original?.instructor ?? "No instructor"}
                    </p>
                    {original && (
                      <CapacityMeter
                        assignedStudentCount={original.assignedStudentCount}
                        maximumCapacity={original.maximumCapacity}
                        remainingCapacity={original.remainingCapacity}
                      />
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
      {isEditing && (
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className={glassButton}
            disabled={saving}
            onClick={() => {
              onFeedback(null);
              setValues(offeringToForm(offering));
              setIsEditing(false);
            }}
          >
            Cancel
          </button>
          <button type="submit" className={glassButton} disabled={saving} aria-busy={saving}>
            {saving ? "Saving changes..." : "Save offering"}
          </button>
        </div>
      )}
    </form>
  );
}

export function OfferingsPage() {
  const account = useAccount();
  const isAdministrator = canCreateTerms(account.data?.role);
  const terms = useTerms(isAdministrator);
  const [selectedTermId, setSelectedTermId] = useState("");
  const offerings = useOfferings(selectedTermId || null);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(null);
  const selectedOffering = useMemo(
    () => offerings.data?.find((offering) => offering.id === selectedOfferingId) ?? null,
    [offerings.data, selectedOfferingId],
  );
  const detail = useOfferingDetail(selectedOfferingId);
  const selectedDetail = detail.data?.id === selectedOfferingId ? detail.data : null;
  const update = useUpdateOffering(selectedTermId || null);
  const removeOffering = useDeleteOffering();
  const removeSlot = useDeleteOfferingSlot(selectedTermId || null);
  const publication = useSetOfferingPublication(selectedTermId || null);
  const mutating =
    update.isPending || removeOffering.isPending || removeSlot.isPending || publication.isPending;
  const [operationMessage, setOperationMessage] = useState<{
    offeringId: string;
    feedback: OfferingFeedback;
  } | null>(null);

  useEffect(() => {
    if (!selectedTermId && terms.data?.[0]) setSelectedTermId(terms.data[0].id);
  }, [selectedTermId, terms.data]);

  useEffect(() => {
    if (!offerings.data) return;
    if (!offerings.data.some((offering) => offering.id === selectedOfferingId)) {
      setSelectedOfferingId(offerings.data[0]?.id ?? null);
    }
  }, [offerings.data, selectedOfferingId]);

  useEffect(() => {
    setOperationMessage(null);
  }, [selectedOfferingId]);

  if (!isAdministrator) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Course catalog</p>
          <h1 className={pageTitle}>Course offerings</h1>
          <p className={pageSubtitle}>
            Review the offerings, eligibility, capacity and weekly slots for an academic term.
          </p>
        </div>
      </div>

      <section className={`${glassPanel} mb-6 p-5`} aria-labelledby="term-selection-heading">
        <label id="term-selection-heading" className={eyebrow} htmlFor="offerings-term">
          Academic term
        </label>
        <QueryState pending={terms.isPending} error={terms.isError} retry={() => terms.refetch()} />
        {terms.data?.length === 0 && (
          <p className="text-sm text-muted">No academic terms have been created yet.</p>
        )}
        {terms.data && terms.data.length > 0 && (
          <select
            id="offerings-term"
            className="w-full max-w-[420px] rounded-xl border border-white bg-white/75 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
            value={selectedTermId}
            disabled={mutating}
            onChange={(event) => {
              setSelectedTermId(event.target.value);
              setSelectedOfferingId(null);
            }}
          >
            {terms.data.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name} · {term.academicYear} · {humanize(term.season)}
              </option>
            ))}
          </select>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.6fr)]">
        <section className={`${glassPanel} h-fit p-5`} aria-labelledby="offerings-list-heading">
          <h2 id="offerings-list-heading" className={eyebrow}>
            Offerings
          </h2>
          <QueryState
            pending={Boolean(selectedTermId) && offerings.isPending}
            error={offerings.isError}
            retry={() => offerings.refetch()}
          />
          {selectedTermId && offerings.data?.length === 0 && (
            <p className="text-xs text-muted">No course offerings exist for this term yet.</p>
          )}
          {offerings.data && offerings.data.length > 0 && (
            <ul className="grid gap-2.5">
              {offerings.data.map((offering) => {
                const selected = offering.id === selectedOfferingId;
                return (
                  <li key={offering.id}>
                    <button
                      type="button"
                      disabled={mutating}
                      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-white bg-white/95 shadow-[0_3px_10px_#090a0f0a]"
                          : "border-white/80 bg-white/55 hover:bg-white/80"
                      }`}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => setSelectedOfferingId(offering.id)}
                    >
                      <span className="block text-sm font-semibold">{offering.course.code}</span>
                      <span className="block text-xs text-muted">
                        {offering.published ? "Published" : "Draft"} · {offering.slotCount} slots
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {offering.course.name}
                      </span>
                      <span className="mt-3 block">
                        <CapacityMeter
                          assignedStudentCount={offering.assignedStudentCount}
                          maximumCapacity={offering.maximumCapacity}
                          remainingCapacity={offering.remainingCapacity}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div>
          <QueryState
            pending={Boolean(selectedOfferingId) && detail.isPending}
            error={detail.isError}
            retry={() => detail.refetch()}
          />
          {!selectedOfferingId && (
            <section className={`${glassPanel} p-8 text-sm text-muted`}>
              Select an offering to view its details.
            </section>
          )}
          {selectedDetail && (
            <OfferingDetailView
              key={selectedDetail.id}
              offering={selectedDetail}
              saving={update.isPending}
              deleting={removeOffering.isPending || removeSlot.isPending}
              publishing={publication.isPending}
              onChangePublication={(published) => {
                if (publication.isPending) return;
                const offeringId = selectedDetail.id;
                setOperationMessage(null);
                publication.mutate(
                  { offeringId, published },
                  {
                    onError: (error) =>
                      setOperationMessage({
                        offeringId,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
              feedback={
                operationMessage?.offeringId === selectedDetail.id
                  ? operationMessage.feedback
                  : null
              }
              onFeedback={(feedback) =>
                setOperationMessage(feedback ? { offeringId: selectedDetail.id, feedback } : null)
              }
              onSave={(body, afterSave) =>
                update.mutate(
                  { offeringId: selectedDetail.id, body },
                  {
                    onSuccess: (updated) => {
                      setOperationMessage(null);
                      afterSave(updated);
                    },
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: selectedDetail.id,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                )
              }
              onDeleteOffering={() => {
                if (selectedDetail.assignedStudentCount > 0) {
                  const message =
                    "This offering has assigned students. Move or remove those assignments before deleting it.";
                  setOperationMessage({
                    offeringId: selectedDetail.id,
                    feedback: { kind: "error", text: message },
                  });
                  return;
                }
                if (
                  !window.confirm(
                    `Delete the ${selectedDetail.course.code} offering? This cannot be undone.`,
                  )
                )
                  return;
                const deletedOfferingId = selectedDetail.id;
                setOperationMessage(null);
                removeOffering.mutate(
                  {
                    offeringId: deletedOfferingId,
                    academicTermId: selectedDetail.academicTermId,
                    courseCode: selectedDetail.course.code,
                  },
                  {
                    onSuccess: () => setSelectedOfferingId(null),
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: deletedOfferingId,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
              onDeleteSlot={(slotId) => {
                const slot = selectedDetail.slots.find((item) => item.id === slotId);
                if ((slot?.assignedStudentCount ?? 0) > 0) {
                  const message =
                    "This slot has assigned students. Move or remove those assignments before deleting it.";
                  setOperationMessage({
                    offeringId: selectedDetail.id,
                    feedback: { kind: "error", text: message },
                  });
                  return;
                }
                if (!window.confirm(`Delete slot ${slotId}? This cannot be undone.`)) return;
                setOperationMessage(null);
                removeSlot.mutate(
                  { offeringId: selectedDetail.id, slotId },
                  {
                    onError: (error) =>
                      setOperationMessage({
                        offeringId: selectedDetail.id,
                        feedback: { kind: "error", text: error.message },
                      }),
                  },
                );
              }}
            />
          )}
          {selectedOffering && !selectedDetail && detail.isPending && (
            <div className="sr-only" aria-live="polite">
              Loading {selectedOffering.course.code}
            </div>
          )}
        </div>
      </div>

      {terms.data && terms.data.length > 0 && (
        <CreateOfferingForm
          terms={terms.data}
          defaultTermId={selectedTermId}
          onCreated={(offering) => {
            setSelectedTermId(offering.academicTermId);
            setSelectedOfferingId(offering.id);
          }}
        />
      )}
    </div>
  );
}
