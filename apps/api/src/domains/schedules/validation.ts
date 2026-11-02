import { components } from "../offerings/contract.js";
import { calendarSessionSchema, type CalendarSession } from "./calendar-contract.js";

export type Assignment = {
  courseCode: string;
  offeringRevision: number;
  slotIds: readonly string[];
};
export type CalendarCourse = {
  code: string;
  name: string;
  requiredSessions?: { lecture: number; tutorial: number; lab: number } | null;
};
export type CalendarOffering = {
  academicTermId: string;
  courseCode: string;
  published: boolean;
  revision: number;
  slots: readonly {
    id: string;
    component: string;
    groupNumber: string;
    sessionNumber: number;
    day: number;
    startTime: string;
    endTime: string;
    room: string;
    instructor?: string | null;
    maximumCapacity: number;
    assignedStudentCount: number;
  }[];
};

/** Recurring weekly meetings use Cairo local wall times; touching boundaries do not overlap. */
export function sessionsOverlap(
  a: { day: number; startTime: string; endTime: string },
  b: { day: number; startTime: string; endTime: string },
) {
  return a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime;
}

export function inspectAssignments(
  termId: string,
  requiredCourseCodes: readonly string[],
  assignments: readonly Assignment[],
  courses: readonly CalendarCourse[],
  offerings: readonly CalendarOffering[],
) {
  const issues: string[] = [];
  const sessions: CalendarSession[] = [];
  const codes = new Set(assignments.map((a) => a.courseCode));
  if (!assignments.length) issues.push("No courses have been assigned.");
  if (codes.size !== assignments.length) issues.push("A course is assigned more than once.");
  for (const code of requiredCourseCodes)
    if (!codes.has(code)) issues.push(`${code}: required course is missing.`);
  for (const assignment of assignments) {
    const course = courses.find((c) => c.code === assignment.courseCode);
    const offering = offerings.find(
      (o) => o.courseCode === assignment.courseCode && o.academicTermId === termId,
    );
    if (!course || !offering) {
      issues.push(`${assignment.courseCode}: course or term offering is missing.`);
      continue;
    }
    if (!offering.published) issues.push(`${course.code}: offering is unpublished.`);
    if (offering.revision !== assignment.offeringRevision)
      issues.push(`${course.code}: assigned offering has changed.`);
    if (new Set(assignment.slotIds).size !== assignment.slotIds.length)
      issues.push(`${course.code}: duplicate slot assignment.`);
    const assigned = offering.slots.filter((slot) => assignment.slotIds.includes(slot.id));
    if (assigned.length !== assignment.slotIds.length)
      issues.push(`${course.code}: an assigned slot is missing.`);
    if (!course.requiredSessions)
      issues.push(`${course.code}: component requirements are missing.`);
    for (const component of components) {
      const slots = assigned.filter((s) => s.component === component);
      const expected = course.requiredSessions?.[component] ?? 0;
      const numbers = new Set(slots.map((s) => s.sessionNumber));
      if (
        slots.length !== expected ||
        numbers.size !== expected ||
        slots.some((s) => s.sessionNumber < 1 || s.sessionNumber > expected)
      )
        issues.push(
          `${course.code}: all ${expected} required ${component} sessions must be assigned.`,
        );
      if (new Set(slots.map((s) => s.groupNumber)).size > 1)
        issues.push(`${course.code}: ${component} sessions belong to different groups.`);
    }
    for (const slot of assigned) {
      if (slot.endTime <= slot.startTime || !slot.room.trim())
        issues.push(`${course.code}: slot time or room is invalid.`);
      if (slot.assignedStudentCount > slot.maximumCapacity)
        issues.push(`${course.code}: slot exceeds capacity.`);
      if (!components.includes(slot.component as CalendarSession["component"])) {
        issues.push(`${course.code}: unknown component.`);
        continue;
      }
      const parsed = calendarSessionSchema.safeParse({
        id: `${course.code}:${slot.id}`,
        courseCode: course.code,
        courseName: course.name,
        component: slot.component as CalendarSession["component"],
        groupNumber: slot.groupNumber,
        sessionNumber: slot.sessionNumber,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
        instructor: slot.instructor ?? null,
      });
      if (parsed.success) sessions.push(parsed.data);
      else issues.push(`${course.code}: assigned session data is invalid.`);
    }
  }
  sessions.sort(
    (a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id),
  );
  for (let i = 0; i < sessions.length; i++) {
    const a = sessions[i]!;
    for (const b of sessions.slice(i + 1)) {
      if (sessionsOverlap(a, b))
        issues.push(`${a.courseCode} and ${b.courseCode}: timetable clash.`);
    }
  }
  return {
    sessions,
    issues: [...new Set(issues)],
    daysOff: [0, 1, 2, 3, 4, 5, 6].filter((day) => !sessions.some((s) => s.day === day)),
  };
}
