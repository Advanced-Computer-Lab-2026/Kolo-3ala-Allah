import type { OfferingDetail, UpdateOfferingBody } from "./queries";

export type SlotForm = NonNullable<UpdateOfferingBody["slots"]>[number] & { instructor: string };
export type OfferingForm = {
  published: boolean;
  instructors: string;
  eligibleGroups: OfferingDetail["eligibleGroups"];
  slots: SlotForm[];
};

export function offeringToForm(offering: OfferingDetail): OfferingForm {
  return {
    published: offering.published,
    instructors: offering.instructors.join("\n"),
    eligibleGroups: offering.eligibleGroups.map((group) => ({ ...group })),
    slots: offering.slots.map((slot) => ({
      id: slot.id,
      component: slot.component,
      groupNumber: slot.groupNumber,
      sessionNumber: slot.sessionNumber,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room,
      instructor: slot.instructor ?? "",
      maximumCapacity: slot.maximumCapacity,
    })),
  };
}

function lines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function offeringFormToBody(
  values: OfferingForm,
  offering: OfferingDetail,
): { body: UpdateOfferingBody | null } | { error: string } {
  const eligibleGroups = values.eligibleGroups.map((group) => ({
    ...group,
    major: group.major.trim(),
  }));
  if (!eligibleGroups.length) return { error: "Select at least one eligible major and semester." };
  if (
    eligibleGroups.some(
      (group) =>
        !group.major ||
        !Number.isInteger(group.semester) ||
        group.semester < 1 ||
        group.semester > 10,
    )
  )
    return { error: "Each eligible group needs a major and a whole semester number from 1 to 10." };
  for (const slot of values.slots) {
    const label = `${slot.component} group ${slot.groupNumber}, session ${slot.sessionNumber}`;
    const assigned = offering.slots.find((item) => item.id === slot.id)?.assignedStudentCount ?? 0;
    if (!slot.groupNumber.trim() || !slot.room.trim())
      return { error: `${label}: group number and room are required.` };
    if (slot.endTime <= slot.startTime)
      return { error: `${label}: end time must follow start time.` };
    if (!Number.isInteger(slot.maximumCapacity) || slot.maximumCapacity < Math.max(1, assigned))
      return {
        error: `${label}: capacity must be a whole number of at least ${Math.max(1, assigned)}${assigned ? ` (${assigned} students are assigned)` : ""}.`,
      };
  }
  const instructors = [...new Set(lines(values.instructors))];
  if (!instructors.length) return { error: "Assign at least one instructor." };
  const slots = values.slots.map((slot) => ({
    ...slot,
    groupNumber: slot.groupNumber.trim(),
    room: slot.room.trim(),
    instructor: slot.instructor.trim() || null,
  }));
  const originalSlots = offering.slots.map((slot) => ({
    id: slot.id,
    component: slot.component,
    groupNumber: slot.groupNumber,
    sessionNumber: slot.sessionNumber,
    day: slot.day,
    startTime: slot.startTime,
    endTime: slot.endTime,
    room: slot.room,
    instructor: slot.instructor ?? null,
    maximumCapacity: slot.maximumCapacity,
  }));
  const body: UpdateOfferingBody = {};
  if (values.published !== offering.published) body.published = values.published;
  if (JSON.stringify(instructors) !== JSON.stringify(offering.instructors))
    body.instructors = instructors;
  if (JSON.stringify(eligibleGroups) !== JSON.stringify(offering.eligibleGroups))
    body.eligibleGroups = eligibleGroups;
  if (JSON.stringify(slots) !== JSON.stringify(originalSlots)) body.slots = slots;
  return {
    body: Object.keys(body).length ? { ...body, expectedRevision: offering.revision } : null,
  };
}
