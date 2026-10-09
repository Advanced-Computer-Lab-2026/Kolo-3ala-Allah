import type { Preference, PreferencesInput, PreferencesView } from "./preferences-queries";
export const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export function movePreference(preferences: Preference[], index: number, delta: -1 | 1) {
  const target = index + delta;
  if (target < 0 || target >= preferences.length) return preferences;
  const next = [...preferences];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
export function preferenceFormError(preferences: Preference[], note: string) {
  if (note.trim().length > 1000) return "Keep the note within 1,000 characters.";
  if (preferences.length > 30) return "You may rank up to 30 preferences.";
  const seen = new Set<string>();
  for (const preference of preferences) {
    if (preference.kind === "time" && preference.endTime <= preference.startTime)
      return "Every time range must end after it starts.";
    if (preference.kind === "group" && !preference.offeringId)
      return "Choose a published group for every group preference.";
    const key = JSON.stringify(preference);
    if (seen.has(key)) return "Remove duplicate preferences before saving.";
    seen.add(key);
  }
  return null;
}
export function preferencePayload(
  view: PreferencesView,
  preferences: Preference[],
  note: string,
): PreferencesInput {
  return {
    academicTermId: view.academicTerm.id,
    revision: view.revision,
    preferences,
    note: note.trim(),
  };
}
