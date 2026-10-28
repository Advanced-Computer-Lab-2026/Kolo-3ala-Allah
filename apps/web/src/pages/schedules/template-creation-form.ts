import type { TemplateCreationOptions, StandardTemplateCreation } from "./queries";

export const templateComponents = ["lecture", "tutorial", "lab"] as const;
export const templateDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export type TemplateOffering = TemplateCreationOptions["offerings"][number];
export function templateOfferingGroups(
  offering: TemplateOffering,
  component: (typeof templateComponents)[number],
) {
  const groups = new Map<string, TemplateOffering["slots"]>();
  for (const slot of offering.slots.filter((slot) => slot.component === component))
    groups.set(slot.groupNumber, [...(groups.get(slot.groupNumber) ?? []), slot]);
  return [...groups].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
}
export function selectTemplateOfferingGroup(
  assignment: StandardTemplateCreation["assignments"][number],
  offering: TemplateOffering,
  component: (typeof templateComponents)[number],
  groupNumber: string,
) {
  const componentIds = new Set(
    offering.slots.filter((slot) => slot.component === component).map((slot) => slot.id),
  );
  const validIds = new Set(offering.slots.map((slot) => slot.id));
  return {
    ...assignment,
    offeringRevision: offering.revision,
    slotIds: [
      ...assignment.slotIds.filter((id) => validIds.has(id) && !componentIds.has(id)),
      ...offering.slots
        .filter((slot) => slot.component === component && slot.groupNumber === groupNumber)
        .map((slot) => slot.id),
    ],
  };
}
