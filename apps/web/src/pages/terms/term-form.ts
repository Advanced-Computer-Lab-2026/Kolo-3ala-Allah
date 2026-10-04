import type { paths } from "../../shared/api/schema";

export type CreateTermBody = NonNullable<
  paths["/api/terms"]["post"]["requestBody"]
>["content"]["application/json"];
export type UpdateTermBody = NonNullable<
  paths["/api/terms/{termId}"]["patch"]["requestBody"]
>["content"]["application/json"];
export type AcademicTerm =
  paths["/api/terms"]["get"]["responses"][200]["content"]["application/json"][number];
export type TermFormValues = Record<keyof CreateTermBody, string>;
type DateField = Exclude<keyof CreateTermBody, "name" | "academicYear" | "season">;

export const seasons: readonly CreateTermBody["season"][] = ["winter", "spring", "summer"];
export const termPeriodFields: readonly { name: DateField; label: string }[] = [
  { name: "startsAt", label: "Term start" },
  { name: "endsAt", label: "Term end" },
  { name: "teachingStartsAt", label: "Teaching start" },
  { name: "teachingEndsAt", label: "Teaching end" },
];
export const deadlineFields: readonly { name: DateField; label: string; hint: string }[] = [
  {
    name: "advisingDeadline",
    label: "Advising deadline",
    hint: "Advising actions are blocked after this time.",
  },
  {
    name: "swapDeadline",
    label: "Normal-student whole-schedule swap deadline",
    hint: "Normal students cannot swap their whole schedule after this time.",
  },
];
export const emptyTermForm: TermFormValues = {
  name: "",
  academicYear: "",
  season: "",
  startsAt: "",
  endsAt: "",
  teachingStartsAt: "",
  teachingEndsAt: "",
  advisingDeadline: "",
  swapDeadline: "",
};

export function canCreateTerms(role: string | undefined) {
  return role === "administrator";
}

const cairoClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
function cairoOffset(instant: number) {
  const part = Object.fromEntries(
    cairoClock.formatToParts(new Date(instant)).map((p) => [p.type, Number(p.value)]),
  );
  return (
    Date.UTC(part.year!, part.month! - 1, part.day!, part.hour!, part.minute!, part.second!) -
    instant
  );
}

// University dates are Cairo wall-clock times, whatever the browser's timezone.
export function cairoLocalToInstant(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part ?? 0));
  const wall = Date.UTC(year!, month! - 1, day!, hour!, minute!, second!);
  if (new Date(wall).toISOString().slice(0, 16) !== value.slice(0, 16)) return null;
  const instant = wall - cairoOffset(wall - cairoOffset(wall));
  return new Date(instant).toISOString();
}

export function instantToCairoLocal(value: string) {
  const part = Object.fromEntries(
    cairoClock.formatToParts(new Date(value)).map((p) => [p.type, p.value]),
  );
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

export function termToFormValues(term: AcademicTerm): TermFormValues {
  return {
    name: term.name,
    academicYear: term.academicYear,
    season: term.season,
    startsAt: instantToCairoLocal(term.startsAt),
    endsAt: instantToCairoLocal(term.endsAt),
    teachingStartsAt: instantToCairoLocal(term.teachingStartsAt),
    teachingEndsAt: instantToCairoLocal(term.teachingEndsAt),
    advisingDeadline: instantToCairoLocal(term.advisingDeadline),
    swapDeadline: instantToCairoLocal(term.swapDeadline),
  };
}

export function toCreateTermBody(
  values: TermFormValues,
): { body: CreateTermBody } | { error: string } {
  const season = seasons.find((option) => option === values.season);
  if (!values.name.trim() || !values.academicYear.trim() || !season)
    return { error: "Enter the term name, academic year and season." };
  const dates = {} as Record<DateField, string>;
  for (const field of [...termPeriodFields, ...deadlineFields]) {
    const instant = cairoLocalToInstant(values[field.name]);
    if (!instant) return { error: `Enter a valid ${field.label.toLowerCase()}.` };
    dates[field.name] = instant;
  }
  if (dates.startsAt >= dates.endsAt) return { error: "The term must start before it ends." };
  if (dates.teachingStartsAt >= dates.teachingEndsAt)
    return { error: "Teaching must start before it ends." };
  if (dates.teachingStartsAt < dates.startsAt || dates.teachingEndsAt > dates.endsAt)
    return { error: "Teaching dates must fall within the term." };
  return {
    body: {
      name: values.name.trim(),
      academicYear: values.academicYear.trim(),
      season,
      ...dates,
    },
  };
}

export function createTermErrorMessage(status: number, message?: string) {
  if (status === 403) return "Only administrators can create academic terms.";
  if ((status === 400 || status === 409) && message) return message;
  if (status === 400) return "Check the term details and try again.";
  return "Could not create the academic term. Please try again.";
}

export function updateTermErrorMessage(status: number, message?: string) {
  if (status === 403) return "Only administrators can update academic terms.";
  if (status === 404) return "This academic term no longer exists. Reload the list and try again.";
  if ((status === 400 || status === 409) && message) return message;
  if (status === 400) return "Check the term details and try again.";
  return "Could not update the academic term. Please try again.";
}
