import { useState, type FormEvent } from "react";
import { useCourses } from "../../courses/queries";
import type { AcademicTerm } from "../../terms/term-form";
import { humanize } from "../../../shared/ui/labels";
import { notify } from "../../../shared/ui/messages";
import { QueryState } from "../../../shared/ui/QueryState";
import { detailLabel, eyebrow, glassButton, glassPanel } from "../../../shared/ui/styles";
import {
  dayNames,
  eligibleGroupKey,
  eligibleMajors,
  eligibleSemesters,
  emptyOfferingForm,
  emptySlotRow,
  removeSlotRow,
  slotCapacityPreview,
  slotComponents,
  toCreateOfferingBody,
  toggleEligibleGroup,
  type OfferingFormValues,
  type SlotComponent,
  type SlotRow,
} from "../offering-form";
import { useCreateOffering, type OfferingDetail } from "../queries";

const labelClass = "mb-2 block text-xs font-semibold";
const inputClass =
  "w-full rounded-xl border border-white bg-white/70 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:opacity-55";
const fieldsetClass = "m-0 min-w-0 border-0 p-0";

export function CreateOfferingForm({
  terms,
  defaultTermId,
  onCreated,
}: {
  terms: readonly AcademicTerm[];
  defaultTermId: string;
  onCreated: (offering: OfferingDetail) => void;
}) {
  const courses = useCourses();
  const create = useCreateOffering();
  const [values, setValues] = useState<OfferingFormValues>(() => emptyOfferingForm(defaultTermId));
  const pending = create.isPending;
  const academicTermId = values.academicTermId || defaultTermId;

  const set = <Key extends keyof OfferingFormValues>(name: Key, value: OfferingFormValues[Key]) =>
    setValues((current) => ({ ...current, [name]: value }));
  const setSlot = (key: number, change: Partial<SlotRow>) =>
    setValues((current) => ({
      ...current,
      slots: current.slots.map((slot) => (slot.key === key ? { ...slot, ...change } : slot)),
    }));
  const addSlot = (component: SlotComponent) =>
    setValues((current) => ({ ...current, slots: [...current.slots, emptySlotRow(component)] }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const result = toCreateOfferingBody({ ...values, academicTermId });
    if ("error" in result) {
      notify.error(result.error);
      return;
    }
    create.mutate(result.body, {
      onSuccess: (offering) => {
        setValues(emptyOfferingForm(offering.academicTermId));
        onCreated(offering);
      },
    });
  }

  return (
    <form
      className={`${glassPanel} mt-6 grid gap-8 p-6`}
      onSubmit={submit}
      noValidate
      aria-labelledby="create-offering-heading"
    >
      <div>
        <h2 id="create-offering-heading" className="text-lg font-semibold tracking-[-0.02em]">
          Create course offering
        </h2>
        <p className="text-xs text-muted">
          Deliver a catalogue course in an academic term with its lecture, tutorial and lab groups.
          Assigned students and remaining capacity are calculated by the system.
        </p>
      </div>

      <fieldset className={fieldsetClass} disabled={pending}>
        <legend className={eyebrow}>Offering</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="offering-term">
              Academic term
            </label>
            <select
              id="offering-term"
              className={inputClass}
              required
              value={academicTermId}
              onChange={(event) => set("academicTermId", event.target.value)}
            >
              <option value="">Select a term</option>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name} · {term.academicYear} · {humanize(term.season)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="offering-course">
              Catalogue course
            </label>
            <QueryState
              pending={courses.isPending}
              error={courses.isError}
              retry={() => courses.refetch()}
            />
            {courses.data && (
              <select
                id="offering-course"
                className={inputClass}
                required
                value={values.courseCode}
                onChange={(event) => set("courseCode", event.target.value)}
              >
                <option value="">Select a course</option>
                {courses.data.map((course) => (
                  <option key={course.id} value={course.code}>
                    {course.code} – {course.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className={labelClass} htmlFor="offering-instructors">
              Instructors
            </label>
            <textarea
              id="offering-instructors"
              className={`${inputClass} min-h-[96px] resize-y`}
              required
              aria-describedby="offering-instructors-hint"
              placeholder={"Dr. Name\nEng. Name"}
              value={values.instructors}
              onChange={(event) => set("instructors", event.target.value)}
            />
            <p id="offering-instructors-hint" className="mt-1.5 text-[11px] text-muted">
              One instructor per line.
            </p>
          </div>
          <div>
            <span className={labelClass}>Publication status</span>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white bg-white/70 px-4 py-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-ink"
                checked={values.published}
                aria-describedby="offering-published-hint"
                onChange={(event) => set("published", event.target.checked)}
              />
              <span>Publish this offering</span>
            </label>
            <p id="offering-published-hint" className="mt-1.5 text-[11px] text-muted">
              A course without a published offering in the selected term cannot be scheduled.
            </p>
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldsetClass} disabled={pending}>
        <legend className={eyebrow}>Eligible major/semester groups</legend>
        <div className="grid gap-3">
          {eligibleMajors.map((major) => (
            <div
              key={major}
              className="flex items-center gap-3 max-[650px]:flex-col max-[650px]:items-start"
            >
              <span className="w-14 shrink-0 text-xs font-semibold">{major}</span>
              <div className="flex flex-wrap gap-1.5">
                {eligibleSemesters.map((semester) => {
                  const key = eligibleGroupKey(major, semester);
                  const selected = values.eligibleGroups.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${major} semester ${semester}`}
                      onClick={() =>
                        set("eligibleGroups", toggleEligibleGroup(values.eligibleGroups, key))
                      }
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all disabled:cursor-wait disabled:opacity-55 ${
                        selected
                          ? "bg-ink text-white"
                          : "border border-white/80 bg-white/70 text-ink hover:bg-white"
                      }`}
                    >
                      Sem {semester}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass} disabled={pending}>
        <legend className={eyebrow}>Lecture, tutorial and lab groups</legend>
        {values.slots.length === 0 && (
          <p className="mb-3 text-xs text-muted">
            Add at least one lecture, tutorial or lab group.
          </p>
        )}
        <div className="grid gap-3">
          {values.slots.map((slot, index) => {
            const id = (field: string) => `offering-slot-${slot.key}-${field}`;
            const preview = slotCapacityPreview(slot);
            return (
              <article
                key={slot.key}
                className="rounded-2xl border border-white/80 bg-white/60 p-4"
                aria-label={`Group row ${index + 1}`}
              >
                <div className="mb-3 flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold">
                    Group row {index + 1} · {humanize(slot.component)}
                  </h3>
                  <button
                    type="button"
                    className={glassButton}
                    aria-label={`Remove group row ${index + 1}`}
                    onClick={() => set("slots", removeSlotRow(values.slots, slot.key))}
                  >
                    Remove
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className={labelClass} htmlFor={id("component")}>
                      Type
                    </label>
                    <select
                      id={id("component")}
                      className={inputClass}
                      value={slot.component}
                      onChange={(event) =>
                        setSlot(slot.key, { component: event.target.value as SlotComponent })
                      }
                    >
                      {slotComponents.map((component) => (
                        <option key={component} value={component}>
                          {humanize(component)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("group")}>
                      Group number
                    </label>
                    <input
                      id={id("group")}
                      className={inputClass}
                      required
                      value={slot.groupNumber}
                      onChange={(event) => setSlot(slot.key, { groupNumber: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("day")}>
                      Day
                    </label>
                    <select
                      id={id("day")}
                      className={inputClass}
                      required
                      value={slot.day}
                      onChange={(event) => setSlot(slot.key, { day: event.target.value })}
                    >
                      <option value="">Select a day</option>
                      {dayNames.map((day, dayIndex) => (
                        <option key={day} value={dayIndex}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("room")}>
                      Room
                    </label>
                    <input
                      id={id("room")}
                      className={inputClass}
                      required
                      value={slot.room}
                      onChange={(event) => setSlot(slot.key, { room: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("start")}>
                      Start time
                    </label>
                    <input
                      id={id("start")}
                      className={inputClass}
                      type="time"
                      required
                      value={slot.startTime}
                      onChange={(event) => setSlot(slot.key, { startTime: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("end")}>
                      End time
                    </label>
                    <input
                      id={id("end")}
                      className={inputClass}
                      type="time"
                      required
                      value={slot.endTime}
                      onChange={(event) => setSlot(slot.key, { endTime: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={id("capacity")}>
                      Maximum capacity
                    </label>
                    <input
                      id={id("capacity")}
                      className={inputClass}
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={slot.maximumCapacity}
                      onChange={(event) =>
                        setSlot(slot.key, { maximumCapacity: event.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-white/45 px-3 py-2">
                    <div>
                      <span className={detailLabel}>Assigned</span>
                      <output className="text-sm font-semibold" aria-label="Assigned students">
                        {preview.assignedStudentCount}
                      </output>
                    </div>
                    <div>
                      <span className={detailLabel}>Remaining</span>
                      <output className="text-sm font-semibold" aria-label="Remaining capacity">
                        {preview.remainingCapacity ?? "—"}
                      </output>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {slotComponents.map((component) => (
            <button
              key={component}
              type="button"
              className={glassButton}
              onClick={() => addSlot(component)}
            >
              Add {component} group
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end">
        <button type="submit" className={glassButton} disabled={pending} aria-busy={pending}>
          {pending ? "Creating offering…" : "Create offering"}
        </button>
      </div>
    </form>
  );
}
