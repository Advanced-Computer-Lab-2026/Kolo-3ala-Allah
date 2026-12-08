import { useEffect, useState, type FormEvent } from "react";
import { humanize } from "../../../shared/ui/labels";
import { notify } from "../../../shared/ui/messages";
import { RoomConflictNotice } from "../../../shared/ui/RoomConflictNotice";
import {
  detailLabel,
  eyebrow,
  fieldInput,
  filterGrid,
  glassButton,
  glassPanel,
  badge,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import { offeringFormToBody, offeringToForm, type SlotForm } from "../offering-edit";
import { dayNames, eligibleMajors, eligibleSemesters } from "../offering-form";
import { publicationAction, publicationStatusLabel } from "../offering-publication";
import { type OfferingDetail, type UpdateOfferingBody } from "../queries";
const components = ["lecture", "tutorial", "lab"] as const;
const labelClass = "mb-2 block text-xs font-semibold";
const inputClass = fieldInput;
export type OfferingFeedback = { kind: "error" | "info"; text: string; error?: Error };

export function CapacityMeter({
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
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs text-muted">
        <span>
          {assignedStudentCount}/{maximumCapacity} assigned
        </span>
        <span>{remainingCapacity} remaining</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-wash">
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-250 ease-out"
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function DetailStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <span className={detailLabel}>{label}</span>
      <strong className="text-sm font-semibold">{value}</strong>
    </div>
  );
}

export function OfferingDetailView({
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
      className={`${glassPanel} min-w-0 p-6 motion-safe:animate-rise`}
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
        <div className="flex flex-wrap items-center gap-2">
          <span className={offering.published ? badge.success : badge.neutral}>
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
                {publishing && <span aria-hidden="true" className={spinner} />}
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

      <div className={`${filterGrid} mb-6`}>
        <DetailStat label="Faculty" value={offering.course.faculty ?? "Unknown"} />
        <DetailStat
          label="Course type"
          value={offering.course.courseType ? humanize(offering.course.courseType) : "Unknown"}
        />
        <DetailStat label="Credit hours" value={offering.course.creditHours ?? "Unknown"} />
        <DetailStat label="Revision" value={offering.revision} />
      </div>

      <div className="mb-6 border-y border-line py-4">
        <span className={detailLabel}>Slot places (all sessions)</span>
        <CapacityMeter
          assignedStudentCount={offering.assignedStudentCount}
          maximumCapacity={offering.maximumCapacity}
          remainingCapacity={offering.remainingCapacity}
        />
      </div>
      {feedback && (
        <div
          className={`mb-6 rounded-lg border px-4 py-3 text-sm motion-safe:animate-rise ${
            feedback.kind === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-line bg-white text-muted"
          }`}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.text}
          <RoomConflictNotice error={feedback.error} />
        </div>
      )}

      {isEditing && (
        <label className="mb-6 flex w-fit items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold">
          <input
            type="checkbox"
            className="size-4 accent-accent"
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
                        <label
                          key={semester}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm transition-colors duration-150 hover:border-accent/45 hover:bg-wash has-[:checked]:border-accent/60 has-[:checked]:bg-wash"
                        >
                          <input
                            type="checkbox"
                            className="size-4 accent-accent"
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
                    <li key={instructor} className="text-sm">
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
                      className="rounded-md bg-wash px-2.5 py-1.5 text-sm font-medium"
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

      <h3 className={`${eyebrow} mt-2`}>Slots</h3>
      {values.slots.length === 0 ? (
        <p className="text-xs text-muted">No slots configured for this offering.</p>
      ) : (
        <div className="divide-y divide-line border-y border-line">
          {values.slots.map((slot, index) => {
            const original = offering.slots.find((item) => item.id === slot.id);
            const assigned = original?.assignedStudentCount ?? 0;
            return (
              <article key={slot.id} className="py-4">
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
                  <div className={filterGrid}>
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
          <button type="submit" className={primaryButton} disabled={saving} aria-busy={saving}>
            {saving && <span aria-hidden="true" className={spinner} />}
            {saving ? "Saving changes..." : "Save offering"}
          </button>
        </div>
      )}
    </form>
  );
}
