import { useState } from "react";
import type { paths } from "../../../shared/api/schema";
import { fieldInput, glassButton, spinner } from "../../../shared/ui/styles";
import {
  useAssignAdvisingDraftCourseSlots,
  useChangeAdvisingDraftCourseSlots,
  useRemoveAdvisingDraftCourseSlot,
} from "../queries";

type Offering =
  paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots"]["get"]["responses"][200]["content"]["application/json"];

export function AssignDraftCourseSlots({
  studentId,
  revision,
  offering,
  assigned,
  assignedSlotIds,
}: {
  studentId: string | null;
  revision: number;
  offering: Offering;
  assigned: boolean;
  assignedSlotIds: string[];
}) {
  const [groups, setGroups] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      offering.slots
        .filter((slot) => assignedSlotIds.includes(slot.id))
        .map((slot) => [slot.component, slot.groupNumber]),
    ),
  );
  const assign = useAssignAdvisingDraftCourseSlots(studentId, offering.course.code);
  const change = useChangeAdvisingDraftCourseSlots(studentId, offering.course.code);
  const remove = useRemoveAdvisingDraftCourseSlot(studentId, offering.course.code);
  const mutation = assigned ? change : assign;
  const components = (["lecture", "tutorial", "lab"] as const).filter((component) =>
    offering.slots.some((slot) => slot.component === component),
  );
  if (!components.length) return null;
  return (
    <form
      className="mt-4 border-t border-line pt-4 motion-safe:animate-fade-in"
      aria-label={assigned ? "Change course slots" : "Assign course slots"}
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate({
          expectedRevision: revision,
          offeringRevision: offering.revision,
          slotIds: offering.slots
            .filter((slot) => groups[slot.component] === slot.groupNumber)
            .map((slot) => slot.id),
        });
      }}
    >
      <p className="text-sm text-muted">
        Select one group per component. All meetings in each group are assigned together. Times use
        Africa/Cairo.
      </p>
      <fieldset
        disabled={mutation.isPending || remove.isPending}
        className="mt-3 grid min-w-0 gap-3 sm:grid-cols-3"
      >
        {components.map((component) => (
          <label key={component} className="min-w-0 text-sm font-semibold capitalize">
            {component} group
            <select
              required
              aria-label={`${component} group`}
              className={`${fieldInput} mt-1 min-h-11 text-base`}
              value={groups[component] ?? ""}
              onChange={(event) => {
                mutation.reset();
                setGroups({ ...groups, [component]: event.target.value });
              }}
            >
              <option value="">Select group</option>
              {[
                ...new Set(
                  offering.slots
                    .filter((slot) => slot.component === component)
                    .map((slot) => slot.groupNumber),
                ),
              ].map((group) => {
                const meetings = offering.slots.filter(
                  (slot) => slot.component === component && slot.groupNumber === group,
                );
                const remaining = Math.min(...meetings.map((slot) => slot.remainingCapacity));
                const alreadyAssigned = meetings.some((slot) => assignedSlotIds.includes(slot.id));
                return (
                  <option key={group} value={group} disabled={remaining === 0 && !alreadyAssigned}>
                    Group {group} · {remaining === 0 ? "Full" : `${remaining} seats remaining`}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
      </fieldset>
      {assigned &&
        components.some((component) =>
          offering.slots.some(
            (slot) => slot.component === component && assignedSlotIds.includes(slot.id),
          ),
        ) && (
          <div className="mt-3 flex min-w-0 flex-wrap gap-2">
            {components
              .filter((component) =>
                offering.slots.some(
                  (slot) => slot.component === component && assignedSlotIds.includes(slot.id),
                ),
              )
              .map((component) => (
                <button
                  key={component}
                  className={`${glassButton} min-h-11`}
                  type="button"
                  disabled={remove.isPending || mutation.isPending}
                  onClick={() =>
                    remove.mutate({
                      component,
                      expectedRevision: revision,
                      offeringRevision: offering.revision,
                    })
                  }
                >
                  {remove.isPending ? `Removing ${component} group…` : `Remove ${component} group`}
                </button>
              ))}
          </div>
        )}
      <button
        className={`${glassButton} mt-4 min-h-11`}
        disabled={
          mutation.isPending ||
          remove.isPending ||
          components.some((component) => !groups[component]) ||
          (assigned &&
            (() => {
              const selected = offering.slots
                .filter((slot) => groups[slot.component] === slot.groupNumber)
                .map((slot) => slot.id);
              return (
                selected.length === assignedSlotIds.length &&
                selected.every((id) => assignedSlotIds.includes(id))
              );
            })())
        }
        type="submit"
      >
        {mutation.isPending && <span aria-hidden="true" className={spinner} />}
        {mutation.isPending
          ? assigned
            ? "Changing slots…"
            : "Assigning slots…"
          : assigned
            ? "Change course slots"
            : "Assign course slots"}
      </button>
      {mutation.isError && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {mutation.error.message} Review the course details before retrying.
        </p>
      )}
      {remove.isError && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {remove.error.message} Review the course details before retrying.
        </p>
      )}
    </form>
  );
}
