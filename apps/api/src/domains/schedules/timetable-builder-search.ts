import type { SchedulingPreferencesView } from "../advising/preferences-contract.js";
import { components } from "../offerings/contract.js";
import {
  sessionsOverlap,
  type Assignment,
  type CalendarCourse,
  type CalendarOffering,
} from "./validation.js";

type Offering = CalendarOffering & { offeringId: string };
type Slot = Offering["slots"][number];
type Preference = SchedulingPreferencesView["preferences"][number];
type Choice = { courseCode: string; slots: Slot[]; changes: number };
type Constraint = {
  courseCode: string;
  component: (typeof components)[number];
  label: string;
  options: Choice[];
};
type PreferenceRule = { label: string; matches: (choices: readonly Choice[]) => boolean };
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const defaultSearchLimit = 50_000;

function preferenceRules(preferences: readonly Preference[], offerings: readonly Offering[]) {
  const rules: PreferenceRule[] = [];
  for (const preference of preferences) {
    switch (preference.kind) {
      case "group": {
        const offering = offerings.find(({ offeringId }) => offeringId === preference.offeringId);
        if (offering)
          rules.push({
            label: `${offering.courseCode} ${preference.component} group ${preference.groupNumber}`,
            matches: (choices) =>
              choices.some(
                ({ courseCode, slots }) =>
                  courseCode === offering.courseCode &&
                  slots.some(
                    (slot) =>
                      slot.component === preference.component &&
                      slot.groupNumber === preference.groupNumber,
                  ),
              ),
          });
        break;
      }
      case "day-off":
        rules.push({
          label: `${weekdays[preference.day]} off`,
          matches: (choices) =>
            choices.every(({ slots }) => slots.every((slot) => slot.day !== preference.day)),
        });
        break;
      case "day":
        rules.push({
          label: `${preference.direction === "preferred" ? "Prefer" : "Avoid"} ${weekdays[preference.day]}`,
          matches: (choices) =>
            choices.some(({ slots }) => slots.some((slot) => slot.day === preference.day)) ===
            (preference.direction === "preferred"),
        });
        break;
      case "time": {
        const preferred = preference.direction === "preferred";
        rules.push({
          label: `${preferred ? "Prefer" : "Avoid"} ${preference.startTime}–${preference.endTime}${preference.day === null ? "" : ` on ${weekdays[preference.day]}`}`,
          matches: (choices) =>
            choices.some(({ slots }) =>
              slots.some(
                (slot) =>
                  (preference.day === null || preference.day === slot.day) &&
                  (preferred
                    ? slot.startTime >= preference.startTime && slot.endTime <= preference.endTime
                    : sessionsOverlap(slot, { ...preference, day: slot.day })),
              ),
            ) === preferred,
        });
        break;
      }
    }
  }
  return rules;
}

function compatible(slots: readonly Slot[], assigned: readonly Slot[]) {
  return slots.every((slot) => assigned.every((other) => !sessionsOverlap(slot, other)));
}

function componentGroups(
  offering: Offering,
  assignment: Assignment,
  component: (typeof components)[number],
  required: number,
) {
  const groups = new Map<string, Slot[]>();
  const retained = new Set(assignment.slotIds);
  const current = offering.slots.filter(
    (slot) => slot.component === component && retained.has(slot.id),
  );
  for (const slot of offering.slots) {
    if (slot.component !== component) continue;
    const group = groups.get(slot.groupNumber);
    if (group) group.push(slot);
    else groups.set(slot.groupNumber, [slot]);
  }
  return [...groups.values()]
    .filter(
      (slots) =>
        slots.length === required &&
        new Set(slots.map(({ sessionNumber }) => sessionNumber)).size === required &&
        slots.every(
          (slot, index) =>
            Number.isInteger(slot.sessionNumber) &&
            slot.sessionNumber >= 1 &&
            slot.sessionNumber <= required &&
            slot.startTime < slot.endTime &&
            slot.room.trim() &&
            slot.assignedStudentCount + Number(!retained.has(slot.id)) <= slot.maximumCapacity &&
            compatible([slot], slots.slice(0, index)),
        ),
    )
    .map((slots) => ({
      courseCode: assignment.courseCode,
      slots: slots.sort((left, right) => left.sessionNumber - right.sessionNumber),
      changes: Number(current.some((slot) => !slots.includes(slot))),
    }))
    .sort(
      (left, right) =>
        left.changes - right.changes ||
        left.slots[0]!.groupNumber.localeCompare(right.slots[0]!.groupNumber, undefined, {
          numeric: true,
        }),
    );
}

export function searchAdvisingTimetable({
  assignments,
  courses,
  offerings,
  preferences,
  searchLimit = defaultSearchLimit,
}: {
  assignments: readonly Assignment[];
  courses: readonly CalendarCourse[];
  offerings: readonly Offering[];
  preferences: readonly Preference[];
  searchLimit?: number;
}) {
  const constraints: Constraint[] = [];
  const issues: string[] = [];
  for (const assignment of assignments) {
    const offering = offerings.find(({ courseCode }) => courseCode === assignment.courseCode);
    const required = courses.find(({ code }) => code === assignment.courseCode)?.requiredSessions;
    if (!offering?.published || !required) {
      issues.push(
        `${assignment.courseCode}: published groups or session requirements are unavailable.`,
      );
      continue;
    }
    for (const component of components) {
      if (required[component] === 0) continue;
      const label = `${assignment.courseCode} ${component}`;
      const options = componentGroups(offering, assignment, component, required[component]);
      if (!options.length) issues.push(`${label}: no complete group has an available seat.`);
      else constraints.push({ courseCode: assignment.courseCode, component, label, options });
    }
  }
  if (issues.length) return { assignments: null, issues, limited: false };
  constraints.sort(
    (left, right) =>
      left.options.length - right.options.length || left.label.localeCompare(right.label),
  );
  const rules = preferenceRules(preferences, offerings);
  const maxScore = 2 ** rules.length - 1;
  const chosen: Choice[] = [];
  const blockers = new Map<Constraint, Set<Constraint>>();
  let remaining = searchLimit;
  let limited = false;
  let best: { choices: Choice[]; changes: number; score: number; outcomes: boolean[] } | undefined;

  function visit(index: number, changes: number) {
    if (best && (changes > best.changes || (changes === best.changes && best.score === maxScore)))
      return;
    if (index === constraints.length) {
      const outcomes = rules.map(({ matches }) => matches(chosen));
      const score = outcomes.reduce((total, met) => total * 2 + Number(met), 0);
      if (!best || changes < best.changes || (changes === best.changes && score > best.score))
        best = { choices: [...chosen], changes, score, outcomes };
      return;
    }
    const constraint = constraints[index]!;
    let fits = false;
    const conflicts = new Set<Constraint>();
    for (const option of constraint.options) {
      if (remaining-- <= 0) {
        limited = true;
        return;
      }
      const overlappingConstraints = chosen.flatMap((choice, choiceIndex) =>
        compatible(option.slots, choice.slots) ? [] : [constraints[choiceIndex]!],
      );
      if (overlappingConstraints.length) {
        for (const conflict of overlappingConstraints) conflicts.add(conflict);
        continue;
      }
      fits = true;
      chosen.push(option);
      visit(index + 1, changes + option.changes);
      chosen.pop();
      if (limited || (best?.changes === 0 && best.score === maxScore)) return;
    }
    if (!fits) {
      const existing = blockers.get(constraint) ?? new Set<Constraint>();
      for (const conflict of conflicts) existing.add(conflict);
      blockers.set(constraint, existing);
    }
  }

  visit(0, 0);
  if (!best) {
    const courseNames = new Map(courses.map(({ code, name }) => [code, name]));
    const list = new Intl.ListFormat("en", { type: "conjunction" });
    const describe = ({ courseCode, component }: Constraint) =>
      `${[courseCode, courseNames.get(courseCode)].filter(Boolean).join(" ")} (${component})`;
    return {
      assignments: null,
      limited,
      issues: limited
        ? ["The search reached its limit. Assign a group manually and try again."]
        : [...blockers.entries()]
            .sort(([left], [right]) => left.label.localeCompare(right.label))
            .map(
              ([constraint, conflicts]) =>
                `${describe(constraint)}: available groups clash with ${list.format([...conflicts].map(describe).sort())}.`,
            ),
    };
  }
  const { choices, outcomes } = best;
  return {
    limited,
    issues: [],
    preferences: rules.map(({ label }, index) => ({ label, met: outcomes[index]! })),
    assignments: assignments.map(({ courseCode }) => ({
      courseCode,
      offeringRevision: offerings.find((offering) => offering.courseCode === courseCode)!.revision,
      slotIds: choices
        .filter((choice) => choice.courseCode === courseCode)
        .flatMap(({ slots }) => slots.map(({ id }) => id)),
    })),
  };
}
