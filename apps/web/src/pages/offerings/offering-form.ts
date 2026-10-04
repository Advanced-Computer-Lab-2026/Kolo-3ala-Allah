import type { paths } from "../../shared/api/schema";
import { availableSemesters, standardMajors } from "../courses/course-form";

export type CreateOfferingBody =
  paths["/api/offerings"]["post"]["requestBody"]["content"]["application/json"];
export type SlotComponent = CreateOfferingBody["slots"][number]["component"];

export const slotComponents: readonly SlotComponent[] = ["lecture", "tutorial", "lab"];
export const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const eligibleMajors = standardMajors;
export const eligibleSemesters = availableSemesters;

export type SlotRow = {
  key: number;
  component: SlotComponent;
  groupNumber: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  maximumCapacity: string;
};

export type OfferingFormValues = {
  academicTermId: string;
  courseCode: string;
  instructors: string;
  eligibleGroups: string[];
  published: boolean;
  slots: SlotRow[];
};

let nextSlotKey = 0;

export function emptySlotRow(component: SlotComponent = "lecture"): SlotRow {
  nextSlotKey += 1;
  return {
    key: nextSlotKey,
    component,
    groupNumber: "1",
    day: "",
    startTime: "",
    endTime: "",
    room: "",
    maximumCapacity: "",
  };
}

export function emptyOfferingForm(academicTermId = ""): OfferingFormValues {
  return {
    academicTermId,
    courseCode: "",
    instructors: "",
    eligibleGroups: [],
    published: false,
    slots: [emptySlotRow("lecture")],
  };
}

export const eligibleGroupKey = (major: string, semester: number) => `${major}:${semester}`;

export function toggleEligibleGroup(groups: readonly string[], key: string): string[] {
  return groups.includes(key) ? groups.filter((group) => group !== key) : [...groups, key];
}

export function removeSlotRow(slots: readonly SlotRow[], key: number): SlotRow[] {
  return slots.filter((slot) => slot.key !== key);
}

/** Read-only capacity preview: a new group has no assigned students yet. */
export function slotCapacityPreview(row: Pick<SlotRow, "maximumCapacity">) {
  const capacity = Number(row.maximumCapacity);
  const valid = row.maximumCapacity.trim() !== "" && Number.isInteger(capacity) && capacity >= 1;
  return { assignedStudentCount: 0, remainingCapacity: valid ? capacity : null };
}

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function parseInstructors(text: string) {
  return [
    ...new Set(
      text
        .split(/\r?\n/)
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
}

export function toCreateOfferingBody(
  values: OfferingFormValues,
): { body: CreateOfferingBody } | { error: string } {
  if (!values.academicTermId) return { error: "Select an academic term." };
  if (!values.courseCode.trim()) return { error: "Select a catalogue course." };
  const instructors = parseInstructors(values.instructors);
  if (!instructors.length) return { error: "Assign at least one instructor." };
  const eligibleGroups = values.eligibleGroups.map((key) => {
    const [major = "", semester = ""] = key.split(":");
    return { major, semester: Number(semester) };
  });
  if (!eligibleGroups.length) return { error: "Add at least one eligible major/semester group." };
  if (!values.slots.length) return { error: "Add at least one lecture, tutorial or lab group." };

  const slots: CreateOfferingBody["slots"] = [];
  for (const [index, row] of values.slots.entries()) {
    const label = `Group row ${index + 1}`;
    const groupNumber = row.groupNumber.trim();
    const room = row.room.trim();
    const day = Number(row.day);
    const maximumCapacity = Number(row.maximumCapacity);
    if (!slotComponents.includes(row.component))
      return { error: `${label}: choose lecture, tutorial or lab.` };
    if (!groupNumber) return { error: `${label}: group number is required.` };
    if (row.day === "" || !Number.isInteger(day) || day < 0 || day > 6)
      return { error: `${label}: choose a day.` };
    if (!timePattern.test(row.startTime) || !timePattern.test(row.endTime))
      return { error: `${label}: enter start and end times.` };
    if (row.startTime >= row.endTime)
      return { error: `${label}: the end time must follow the start time.` };
    if (!room) return { error: `${label}: room is required.` };
    if (
      row.maximumCapacity.trim() === "" ||
      !Number.isInteger(maximumCapacity) ||
      maximumCapacity < 1
    )
      return { error: `${label}: maximum capacity must be a whole number of at least 1.` };
    slots.push({
      component: row.component,
      groupNumber,
      day,
      startTime: row.startTime,
      endTime: row.endTime,
      room,
      maximumCapacity,
    });
  }

  return {
    body: {
      academicTermId: values.academicTermId,
      courseCode: values.courseCode.trim(),
      instructors,
      eligibleGroups,
      published: values.published,
      slots,
    },
  };
}

export function createOfferingErrorMessage(status: number, message?: string): string {
  if (status === 403) return "Only administrators can create course offerings.";
  if (status === 409)
    return message || "This course already has an offering in the selected academic term.";
  if (status === 400 && message) return message;
  return "Could not create the course offering. Please verify the information and try again.";
}
