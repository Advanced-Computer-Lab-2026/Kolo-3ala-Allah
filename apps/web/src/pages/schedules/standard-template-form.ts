import type { StandardTemplateOffering, StandardScheduleTemplate } from "./queries";

export const templateComponents = ["lecture", "tutorial", "lab"] as const;
export const templateDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function offeringGroups(
  offering: StandardTemplateOffering,
  component: (typeof templateComponents)[number],
) {
  const groups = new Map<string, StandardTemplateOffering["slots"]>();
  for (const slot of offering.slots.filter((slot) => slot.component === component)) {
    groups.set(slot.groupNumber, [...(groups.get(slot.groupNumber) ?? []), slot]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
}

export function selectOfferingGroup(
  assignment: StandardScheduleTemplate["assignments"][number],
  offering: StandardTemplateOffering,
  component: (typeof templateComponents)[number],
  groupNumber: string,
) {
  const replacedIds = new Set(
    offering.slots.filter((slot) => slot.component === component).map((slot) => slot.id),
  );
  return {
    ...assignment,
    offeringRevision: offering.revision,
    slotIds: [
      ...assignment.slotIds.filter((id) => !replacedIds.has(id)),
      ...offering.slots
        .filter((slot) => slot.component === component && slot.groupNumber === groupNumber)
        .map((slot) => slot.id),
    ],
  };
}
