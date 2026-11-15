import { useState } from "react";
import type { paths } from "../../../shared/api/schema";
import { fieldInput, glassButton } from "../../../shared/ui/styles";
import { useAssignAdvisingDraftCourseSlots } from "../queries";

type Offering =
  paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots"]["get"]["responses"][200]["content"]["application/json"];

export function AssignDraftCourseSlots({
  studentId,
  revision,
  offering,
  assigned,
}: {
  studentId: string | null;
  revision: number;
  offering: Offering;
  assigned: boolean;
}) {
  const [groups, setGroups] = useState<Record<string, string>>({});
  const assign = useAssignAdvisingDraftCourseSlots(studentId, offering.course.code);
  const components = (["lecture", "tutorial", "lab"] as const).filter((component) =>
    offering.slots.some((slot) => slot.component === component),
  );
  if (assigned)
    return <p className="mt-4 text-sm text-muted">This course already has assigned slots.</p>;
  if (!components.length) return null;
  return (
    <form
      className="mt-4 border-t border-line pt-4"
      aria-label="Assign course slots"
      onSubmit={(event) => {
        event.preventDefault();
        assign.mutate({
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
      <fieldset disabled={assign.isPending} className="mt-3 grid min-w-0 gap-3 sm:grid-cols-3">
        {components.map((component) => (
          <label key={component} className="min-w-0 text-sm font-semibold capitalize">
            {component} group
            <select
              required
              aria-label={`${component} group`}
              className={`${fieldInput} mt-1 min-h-11 text-base`}
              value={groups[component] ?? ""}
              onChange={(event) => {
                assign.reset();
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
                return (
                  <option key={group} value={group} disabled={remaining === 0}>
                    Group {group} · {remaining === 0 ? "Full" : `${remaining} seats remaining`}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
      </fieldset>
      <button
        className={`${glassButton} mt-4 min-h-11`}
        disabled={assign.isPending || components.some((component) => !groups[component])}
        type="submit"
      >
        {assign.isPending ? "Assigning slots…" : "Assign course slots"}
      </button>
      {assign.isError && (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {assign.error.message} Review the refreshed draft and capacity, then try again.
        </p>
      )}
    </form>
  );
}
