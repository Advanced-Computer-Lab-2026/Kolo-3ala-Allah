import { CourseOffering } from "./model.js";
import { getCoursesByCodes } from "../courses/service.js";
import { StudentSchedule, StandardScheduleTemplate } from "../schedules/model.js";
import { getAcademicTerm } from "../terms/service.js";
import { findReleasedScheduleStageForCourse } from "../schedules/service.js";
import {
  inspectAssignments,
  type Assignment,
  type CalendarOffering,
} from "../schedules/validation.js";
import type {
  CreateOfferingInput,
  CreateOfferingSlotInput,
  OfferingDetailView,
  OfferingListItemView,
  SlotComponent,
  UpdateOfferingInput,
} from "./contract.js";
import { updateOfferingSchema } from "./contract.js";
import { Types, type ClientSession } from "mongoose";
import { withOfferingMutation } from "./mutation.js";
export { withOfferingMutation } from "./mutation.js";

export class OfferingReferenceError extends Error {}

export class DuplicateOfferingError extends Error {
  constructor() {
    super("This course already has an offering in the selected academic term.");
  }
}
export class InvalidOfferingError extends Error {}
export class OfferingChangedError extends Error {
  constructor() {
    super("This offering was changed by someone else. Reload it and try again.");
  }
}
export class OfferingScheduleConflictError extends Error {}
export class OfferingNotFoundError extends Error {
  constructor() {
    super("Course offering not found.");
  }
}
export class OfferingSlotNotFoundError extends Error {
  constructor() {
    super("Course offering slot not found.");
  }
}
export class OfferingHasAssignmentsError extends Error {}
export class OfferingPublicationBlockedError extends Error {}

export async function getTermOfferings(
  academicTermId: string,
  codes: readonly string[],
  session: ClientSession | null = null,
) {
  return CourseOffering.find({ academicTermId, courseCode: { $in: codes } })
    .session(session)
    .lean();
}

export async function getPublishedScheduleOfferings(
  academicTermId: string,
  major: string,
  semester: number,
): Promise<OfferingDetailView[]> {
  const offerings = await CourseOffering.find({
    academicTermId,
    published: true,
    eligibleGroups: { $elemMatch: { major, semester } },
  })
    .sort({ courseCode: 1 })
    .lean();
  const [courses, terms] = await Promise.all([courseMapFor(offerings), termMapFor(offerings)]);
  return offerings.map((offering) => detailView(offering, courses, terms));
}

export async function isCourseCodeOffered(courseCode: string): Promise<boolean> {
  return (await CourseOffering.exists({ courseCode })) !== null;
}

type CourseRecord = Awaited<ReturnType<typeof getCoursesByCodes>>[number];
type OfferingRecord = Awaited<ReturnType<typeof getTermOfferings>>[number];
type SlotRecord = OfferingRecord["slots"][number];
type TermRecord = NonNullable<Awaited<ReturnType<typeof getAcademicTerm>>>;
type ScheduleRecord = {
  requiredCourseCodes?: readonly string[];
  assignments: readonly Assignment[];
};

function capacityFor(slots: readonly SlotRecord[]) {
  const maximumCapacity = slots.reduce((total, slot) => total + slot.maximumCapacity, 0);
  const assignedStudentCount = slots.reduce(
    (total, slot) => total + (slot.assignedStudentCount ?? 0),
    0,
  );
  return {
    maximumCapacity,
    assignedStudentCount,
    remainingCapacity: Math.max(0, maximumCapacity - assignedStudentCount),
  };
}

function courseFor(courseCode: string, courses: ReadonlyMap<string, CourseRecord>) {
  const course = courses.get(courseCode);
  return {
    code: courseCode,
    name: course?.name ?? courseCode,
    creditHours: course?.creditHours ?? null,
    courseType: course?.courseType ?? null,
    faculty: course?.faculty ?? null,
  };
}

function slotView(slot: SlotRecord) {
  const assignedStudentCount = slot.assignedStudentCount ?? 0;
  return {
    id: slot.id,
    component: slot.component as SlotComponent,
    groupNumber: slot.groupNumber,
    sessionNumber: slot.sessionNumber,
    day: slot.day,
    startTime: slot.startTime,
    endTime: slot.endTime,
    room: slot.room,
    instructor: slot.instructor ?? null,
    maximumCapacity: slot.maximumCapacity,
    assignedStudentCount,
    remainingCapacity: Math.max(0, slot.maximumCapacity - assignedStudentCount),
  };
}

function listItemView(
  offering: OfferingRecord,
  courses: ReadonlyMap<string, CourseRecord>,
  terms: ReadonlyMap<string, TermRecord>,
): OfferingListItemView {
  const term = terms.get(offering.academicTermId);
  return {
    id: offering._id.toString(),
    academicTermId: offering.academicTermId,
    academicTerm: term
      ? {
          id: term._id.toString(),
          name: term.name,
          academicYear: term.academicYear,
          season: term.season,
        }
      : null,
    course: courseFor(offering.courseCode, courses),
    revision: offering.revision,
    published: offering.published,
    slotCount: offering.slots.length,
    ...capacityFor(offering.slots),
  };
}

function detailView(
  offering: OfferingRecord,
  courses: ReadonlyMap<string, CourseRecord>,
  terms: ReadonlyMap<string, TermRecord>,
): OfferingDetailView {
  return {
    ...listItemView(offering, courses, terms),
    instructors: offering.instructors,
    eligibleGroups: offering.eligibleGroups.flatMap((group) =>
      group.major && group.semester ? [{ major: group.major, semester: group.semester }] : [],
    ),
    slots: offering.slots.map(slotView),
  };
}

async function courseMapFor(offerings: readonly OfferingRecord[]) {
  const courses = await getCoursesByCodes([
    ...new Set(offerings.map((offering) => offering.courseCode)),
  ]);
  return new Map(courses.map((course) => [course.code, course]));
}

async function termMapFor(offerings: readonly OfferingRecord[]) {
  const terms = await Promise.all(
    [...new Set(offerings.map((offering) => offering.academicTermId))].map((id) =>
      getAcademicTerm(id),
    ),
  );
  return new Map(terms.flatMap((term) => (term ? [[term._id.toString(), term] as const] : [])));
}

function toCalendarOffering(offering: OfferingRecord): CalendarOffering {
  return {
    academicTermId: offering.academicTermId,
    courseCode: offering.courseCode,
    published: offering.published,
    revision: offering.revision,
    slots: offering.slots.map((slot) => ({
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
      assignedStudentCount: slot.assignedStudentCount ?? 0,
    })),
  };
}

function mergeOffering(current: OfferingRecord, changes: UpdateOfferingInput): OfferingRecord {
  const assignedBySlot = new Map(
    current.slots.map((slot) => [slot.id, slot.assignedStudentCount ?? 0]),
  );
  return {
    ...current,
    published: changes.published ?? current.published,
    instructors: changes.instructors ? [...new Set(changes.instructors)] : current.instructors,
    eligibleGroups: changes.eligibleGroups
      ? uniqueEligibleGroups(changes.eligibleGroups)
      : current.eligibleGroups,
    slots:
      changes.slots?.map((slot) => ({
        ...slot,
        instructor: slot.instructor ?? null,
        assignedStudentCount: assignedBySlot.get(slot.id) ?? 0,
      })) ?? current.slots,
  } as OfferingRecord;
}

async function validateOfferingState(offering: OfferingRecord) {
  const parsed = updateOfferingSchema.safeParse({
    published: offering.published,
    instructors: offering.instructors,
    eligibleGroups: offering.eligibleGroups,
    slots: offering.slots,
  });
  if (!parsed.success)
    throw new InvalidOfferingError(
      parsed.error.issues[0]?.message ?? "Check the offering details.",
    );
  const sessions = new Set<string>();
  for (const slot of offering.slots) {
    const key = JSON.stringify([slot.component, slot.groupNumber, slot.sessionNumber]);
    if (sessions.has(key))
      throw new InvalidOfferingError(
        `${slot.component} group ${slot.groupNumber}: session ${slot.sessionNumber} is listed more than once.`,
      );
    sessions.add(key);
    if ((slot.assignedStudentCount ?? 0) > slot.maximumCapacity)
      throw new InvalidOfferingError(
        `${slot.component} group ${slot.groupNumber}, session ${slot.sessionNumber}: capacity must be at least ${slot.assignedStudentCount} because that many students are assigned.`,
      );
  }
  try {
    await new CourseOffering(offering).validate();
  } catch (error) {
    const issue = Object.values(
      (error as { errors?: Record<string, { message?: string }> }).errors ?? {},
    )[0];
    throw new InvalidOfferingError(issue?.message ?? "Invalid offering data.");
  }
}

function overlaps(
  a: { day: number; startTime: string; endTime: string },
  b: { day: number; startTime: string; endTime: string },
) {
  return a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime;
}

function scheduleClashes(sessions: ReturnType<typeof inspectAssignments>["sessions"]) {
  return new Map(
    sessions.flatMap((a, index) =>
      sessions
        .slice(index + 1)
        .flatMap((b) =>
          overlaps(a, b)
            ? [
                [
                  JSON.stringify([a.id, b.id].sort()),
                  `${a.courseCode} ${a.component} group ${a.groupNumber} (${a.startTime}-${a.endTime}) overlaps ${b.courseCode} ${b.component} group ${b.groupNumber} (${b.startTime}-${b.endTime}). Choose a different day or time.`,
                ] as const,
              ]
            : [],
        ),
    ),
  );
}

async function assertNoResourceConflicts(
  current: OfferingRecord,
  candidate: OfferingRecord,
  session: ClientSession,
) {
  const others = await CourseOffering.find({ academicTermId: candidate.academicTermId })
    .session(session)
    .lean();
  function conflicts(offering: OfferingRecord) {
    const found = new Map<string, string>();
    const all = [
      offering,
      ...others.filter((other) => other._id.toString() !== offering._id.toString()),
    ];
    const slots = all.flatMap((item) =>
      item.slots.map((slot) => ({ slot, course: item.courseCode })),
    );
    for (const a of offering.slots) {
      for (const b of slots) {
        if (b.course === offering.courseCode && b.slot.id === a.id) continue;
        if (!overlaps(a, b.slot)) continue;
        const room = a.room.trim().toLowerCase() === b.slot.room.trim().toLowerCase();
        const instructor =
          a.instructor?.trim() &&
          a.instructor.trim().toLowerCase() === b.slot.instructor?.trim().toLowerCase();
        const group =
          b.course === offering.courseCode &&
          a.component === b.slot.component &&
          a.groupNumber === b.slot.groupNumber;
        if (!room && !instructor && !group) continue;
        const key = JSON.stringify(
          [`${offering.courseCode}:${a.id}`, `${b.course}:${b.slot.id}`].sort(),
        );
        found.set(
          key,
          `${offering.courseCode} ${a.component} group ${a.groupNumber}: ${room ? `room ${a.room}` : instructor ? `instructor ${a.instructor}` : "another session in this group"} is already scheduled at this time (${b.course}, ${b.slot.startTime}-${b.slot.endTime}). Choose a different time${room ? " or room" : ""}.`,
        );
      }
    }
    return found;
  }
  const baseline = conflicts(current);
  for (const [key, message] of conflicts(candidate))
    if (!baseline.has(key)) throw new OfferingScheduleConflictError(message);
}

function isScheduleRelevant(record: ScheduleRecord, courseCode: string) {
  return record.assignments.some((assignment) => assignment.courseCode === courseCode);
}

function withOfferingReplacement(
  offerings: readonly OfferingRecord[],
  replacement: OfferingRecord,
): CalendarOffering[] {
  const calendarOfferings = offerings.map((offering) =>
    offering.courseCode === replacement.courseCode
      ? toCalendarOffering(replacement)
      : toCalendarOffering(offering),
  );
  if (!calendarOfferings.some((offering) => offering.courseCode === replacement.courseCode))
    calendarOfferings.push(toCalendarOffering(replacement));
  return calendarOfferings;
}

async function assertNoCurrentScheduleConflicts(
  current: OfferingRecord,
  candidate: OfferingRecord,
  session: ClientSession,
) {
  const filter = {
    academicTermId: candidate.academicTermId,
    assignments: {
      $elemMatch: { courseCode: candidate.courseCode },
    },
  };
  const studentSchedules = await StudentSchedule.find(filter).session(session).lean();
  const templates = await StandardScheduleTemplate.find(filter).session(session).lean();
  const records: ScheduleRecord[] = [...studentSchedules, ...templates];
  if (!records.length) return;

  const allCodes = [
    ...new Set(records.flatMap((record) => record.assignments.map((a) => a.courseCode))),
  ];
  const courses = await getCoursesByCodes(allCodes);
  const storedOfferings = await getTermOfferings(candidate.academicTermId, allCodes, session);
  const currentOfferings = withOfferingReplacement(storedOfferings, current);
  const candidateOfferings = withOfferingReplacement(storedOfferings, candidate);

  for (const record of records) {
    if (!isScheduleRelevant(record, candidate.courseCode)) continue;
    const baseline = inspectAssignments(
      candidate.academicTermId,
      record.requiredCourseCodes ?? [],
      record.assignments,
      courses,
      currentOfferings,
    );
    const inspected = inspectAssignments(
      candidate.academicTermId,
      record.requiredCourseCodes ?? [],
      record.assignments,
      courses,
      candidateOfferings,
    );
    const baselineIssues = new Set(baseline.issues);
    const baselineClashes = scheduleClashes(baseline.sessions);
    for (const [key, message] of scheduleClashes(inspected.sessions))
      if (!baselineClashes.has(key)) throw new OfferingScheduleConflictError(message);
    // Templates have no assigned students; removals may make them stale, as DELETE does.
    if (!studentSchedules.includes(record as (typeof studentSchedules)[number])) continue;
    const introduced = inspected.issues.find(
      (issue) => !issue.endsWith("timetable clash.") && !baselineIssues.has(issue),
    );
    if (introduced)
      throw new OfferingScheduleConflictError(
        `This update would invalidate existing schedules: ${introduced}`,
      );
  }
}

function offeringScheduleFilter(offering: OfferingRecord) {
  return {
    academicTermId: offering.academicTermId,
    assignments: {
      $elemMatch: { courseCode: offering.courseCode },
    },
  };
}

async function getStudentScheduleRecords(
  offering: OfferingRecord,
  session: ClientSession | null = null,
) {
  return StudentSchedule.find(offeringScheduleFilter(offering)).session(session).lean() as Promise<
    ScheduleRecord[]
  >;
}

function scheduleReferencesSlot(record: ScheduleRecord, courseCode: string, slotId: string) {
  return record.assignments.some(
    (assignment) => assignment.courseCode === courseCode && assignment.slotIds.includes(slotId),
  );
}

async function assertOfferingCanBeDeleted(offering: OfferingRecord) {
  const assigned = offering.slots.reduce(
    (total, slot) => total + (slot.assignedStudentCount ?? 0),
    0,
  );
  if (assigned > 0)
    throw new OfferingHasAssignmentsError(
      "This offering has assigned students. Move or remove those assignments before deleting it.",
    );
  const records = await getStudentScheduleRecords(offering);
  if (records.some((record) => isScheduleRelevant(record, offering.courseCode)))
    throw new OfferingHasAssignmentsError(
      "This offering is used by student schedules. Move or remove those assignments before deleting it.",
    );
}

async function assertSlotCanBeDeleted(
  offering: OfferingRecord,
  slot: SlotRecord,
  session: ClientSession | null = null,
) {
  if ((slot.assignedStudentCount ?? 0) > 0)
    throw new OfferingHasAssignmentsError(
      "This slot has assigned students. Move or remove those assignments before deleting it.",
    );
  const records = await getStudentScheduleRecords(offering, session);
  if (records.some((record) => scheduleReferencesSlot(record, offering.courseCode, slot.id)))
    throw new OfferingHasAssignmentsError(
      "This slot is used by student schedules. Move or remove those assignments before deleting it.",
    );
}

export async function listOfferingsForTerm(
  academicTermId: string,
): Promise<OfferingListItemView[]> {
  const offerings = await CourseOffering.find({ academicTermId }).sort({ courseCode: 1 }).lean();
  const [courses, terms] = await Promise.all([courseMapFor(offerings), termMapFor(offerings)]);
  return offerings.map((offering) => listItemView(offering, courses, terms));
}

export async function getOfferingById(offeringId: string): Promise<OfferingDetailView | null> {
  if (!Types.ObjectId.isValid(offeringId)) return null;
  const offering = await CourseOffering.findById(offeringId).lean();
  if (!offering) return null;
  const [courses, terms] = await Promise.all([courseMapFor([offering]), termMapFor([offering])]);
  return detailView(offering, courses, terms);
}

export async function updateOffering(
  offeringId: string,
  changes: UpdateOfferingInput,
): Promise<OfferingDetailView | null> {
  if (!Types.ObjectId.isValid(offeringId)) return null;
  const reference = await CourseOffering.findById(offeringId).lean();
  if (!reference) return null;
  return withOfferingMutation(reference.academicTermId, (session) =>
    updateOfferingInSession(offeringId, changes, session),
  );
}

async function updateOfferingInSession(
  offeringId: string,
  changes: UpdateOfferingInput,
  session: ClientSession,
): Promise<OfferingDetailView | null> {
  const current = await CourseOffering.findById(offeringId).session(session).lean();
  if (!current) return null;
  if (changes.expectedRevision !== undefined && changes.expectedRevision !== current.revision)
    throw new OfferingChangedError();
  const candidate = mergeOffering(current, changes);
  await validateOfferingState(candidate);
  const editableState = (offering: OfferingRecord) =>
    updateOfferingSchema.safeParse({
      published: offering.published,
      instructors: offering.instructors,
      eligibleGroups: offering.eligibleGroups,
      slots: offering.slots,
    });
  const previousState = editableState(current);
  const nextState = editableState(candidate);
  if (
    previousState.success &&
    nextState.success &&
    JSON.stringify(previousState.data) === JSON.stringify(nextState.data)
  ) {
    const [courses, terms] = await Promise.all([courseMapFor([current]), termMapFor([current])]);
    return detailView(current, courses, terms);
  }
  for (const slot of current.slots) {
    if (!candidate.slots.some((item) => item.id === slot.id))
      await assertSlotCanBeDeleted(current, slot, session);
  }
  if (changes.slots) await assertNoResourceConflicts(current, candidate, session);
  await assertNoCurrentScheduleConflicts(current, candidate, session);
  const updated = await CourseOffering.findOneAndUpdate(
    { _id: offeringId, revision: current.revision, slots: current.slots },
    {
      $set: {
        published: candidate.published,
        instructors: candidate.instructors,
        eligibleGroups: candidate.eligibleGroups,
        slots: candidate.slots,
      },
      $inc: { revision: 1 },
    },
    { returnDocument: "after", runValidators: true, session },
  ).lean();
  if (!updated) throw new OfferingChangedError();
  const [courses, terms] = await Promise.all([courseMapFor([updated]), termMapFor([updated])]);
  return detailView(updated, courses, terms);
}

export async function deleteOffering(offeringId: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(offeringId)) return false;
  const offering = await CourseOffering.findById(offeringId).lean();
  if (!offering) return false;
  await assertOfferingCanBeDeleted(offering);
  const result = await CourseOffering.deleteOne({
    _id: offeringId,
    revision: offering.revision,
    slots: offering.slots,
  });
  if (result.deletedCount !== 1) throw new OfferingChangedError();
  return true;
}

export async function deleteOfferingSlot(
  offeringId: string,
  slotId: string,
): Promise<OfferingDetailView | null> {
  if (!Types.ObjectId.isValid(offeringId)) return null;
  const current = await CourseOffering.findById(offeringId).lean();
  if (!current) return null;
  const slot = current.slots.find((item) => item.id === slotId);
  if (!slot) throw new OfferingSlotNotFoundError();
  await assertSlotCanBeDeleted(current, slot);
  const candidate = {
    ...current,
    slots: current.slots.filter((item) => item.id !== slotId),
  } as OfferingRecord;
  await validateOfferingState(candidate);
  const updated = await CourseOffering.findOneAndUpdate(
    { _id: offeringId, revision: current.revision, slots: current.slots },
    { $set: { slots: candidate.slots }, $inc: { revision: 1 } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!updated) throw new OfferingChangedError();
  const [courses, terms] = await Promise.all([courseMapFor([updated]), termMapFor([updated])]);
  return detailView(updated, courses, terms);
}

export async function setOfferingPublication(
  offeringId: string,
  published: boolean,
): Promise<OfferingDetailView | null> {
  if (!Types.ObjectId.isValid(offeringId)) return null;
  const reference = await CourseOffering.findById(offeringId).lean();
  if (!reference) return null;
  return withOfferingMutation(reference.academicTermId, async (session) => {
    const current = await CourseOffering.findById(offeringId).session(session).lean();
    if (!current) return null;
    let result = current;
    if (current.published !== published) {
      if (!published) {
        const stage = await findReleasedScheduleStageForCourse(
          current.academicTermId,
          current.courseCode,
          session,
        );
        if (stage)
          throw new OfferingPublicationBlockedError(
            stage === "processed"
              ? "This offering cannot be unpublished because it is used by a processed schedule."
              : "This offering cannot be unpublished because it is used by an active schedule that is Ready for Student Review.",
          );
      }
      // Revision is left unchanged: schedules pin it, and publication does not alter slots.
      const updated = await CourseOffering.findOneAndUpdate(
        { _id: offeringId, revision: current.revision, published: current.published },
        { $set: { published } },
        { returnDocument: "after", session },
      ).lean();
      if (!updated) throw new OfferingChangedError();
      result = updated;
    }
    const [courses, terms] = await Promise.all([courseMapFor([result]), termMapFor([result])]);
    return detailView(result, courses, terms);
  });
}

export function buildOfferingSlots(slots: readonly CreateOfferingSlotInput[]) {
  const sessionCounts = new Map<string, number>();
  return slots.map((slot) => {
    const group = `${slot.component}-${slot.groupNumber}`;
    const sessionNumber = (sessionCounts.get(group) ?? 0) + 1;
    sessionCounts.set(group, sessionNumber);
    return {
      id: `${group}-${sessionNumber}`,
      component: slot.component,
      groupNumber: slot.groupNumber,
      sessionNumber,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room,
      instructor: null,
      maximumCapacity: slot.maximumCapacity,
      assignedStudentCount: 0,
    };
  });
}

function uniqueEligibleGroups(groups: CreateOfferingInput["eligibleGroups"]) {
  const seen = new Set<string>();
  return groups.filter((group) => {
    const key = `${group.major}\u0000${group.semester}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isDuplicateKeyError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function createOffering(input: CreateOfferingInput): Promise<OfferingDetailView> {
  const term = await getAcademicTerm(input.academicTermId);
  if (!term) throw new OfferingReferenceError("The selected academic term does not exist.");
  const [course] = await getCoursesByCodes([input.courseCode]);
  if (!course)
    throw new OfferingReferenceError("The selected course does not exist in the course catalogue.");
  const academicTermId = term._id.toString();
  if (await CourseOffering.exists({ academicTermId, courseCode: course.code }))
    throw new DuplicateOfferingError();
  try {
    const created = await CourseOffering.create({
      academicTermId,
      courseCode: course.code,
      revision: 1,
      published: input.published,
      instructors: [...new Set(input.instructors)],
      eligibleGroups: uniqueEligibleGroups(input.eligibleGroups),
      slots: buildOfferingSlots(input.slots),
    });
    return detailView(
      created.toObject(),
      new Map([[course.code, course]]),
      new Map([[academicTermId, term]]),
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new DuplicateOfferingError();
    throw error;
  }
}

export function createOfferingService() {
  return {
    listOfferingsForTerm,
    getOfferingById,
    createOffering,
    updateOffering,
    deleteOffering,
    deleteOfferingSlot,
    setOfferingPublication,
  };
}

export const offeringService = createOfferingService();

// Public offering lookup for advisory preferences. Full groups remain selectable:
// preferences do not reserve capacity or guarantee a scheduling assignment.
export async function getPublishedPreferenceGroups(
  academicTermId: string,
  major: string | null,
  semester: number | null,
) {
  if (!major || !semester) return [];
  const offerings = await CourseOffering.find({
    academicTermId,
    published: true,
    eligibleGroups: { $elemMatch: { major, semester } },
  })
    .sort({ courseCode: 1 })
    .lean();
  return offerings.flatMap((offering) => {
    const seen = new Set<string>();
    return offering.slots.flatMap((slot) => {
      const key = `${slot.component}:${slot.groupNumber}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [
        {
          offeringId: offering._id.toString(),
          courseCode: offering.courseCode,
          component: slot.component as SlotComponent,
          groupNumber: slot.groupNumber,
        },
      ];
    });
  });
}
