import { CourseOffering } from "./model.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getAcademicTerm } from "../terms/service.js";
import type {
  CreateOfferingInput,
  CreateOfferingSlotInput,
  OfferingDetailView,
  OfferingListItemView,
  SlotComponent,
} from "./contract.js";

export class OfferingReferenceError extends Error {}

export class DuplicateOfferingError extends Error {
  constructor() {
    super("This course already has an offering in the selected academic term.");
  }
}

export async function getTermOfferings(academicTermId: string, codes: readonly string[]) {
  return CourseOffering.find({ academicTermId, courseCode: { $in: codes } }).lean();
}

export async function isCourseCodeOffered(courseCode: string): Promise<boolean> {
  return (await CourseOffering.exists({ courseCode })) !== null;
}

type CourseRecord = Awaited<ReturnType<typeof getCoursesByCodes>>[number];
type OfferingRecord = Awaited<ReturnType<typeof getTermOfferings>>[number];
type SlotRecord = OfferingRecord["slots"][number];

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
): OfferingListItemView {
  return {
    id: offering._id.toString(),
    academicTermId: offering.academicTermId,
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
): OfferingDetailView {
  return {
    ...listItemView(offering, courses),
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

export async function listOfferingsForTerm(
  academicTermId: string,
): Promise<OfferingListItemView[]> {
  const offerings = await CourseOffering.find({ academicTermId }).sort({ courseCode: 1 }).lean();
  const courses = await courseMapFor(offerings);
  return offerings.map((offering) => listItemView(offering, courses));
}

export async function getOfferingById(offeringId: string): Promise<OfferingDetailView | null> {
  const offering = await CourseOffering.findById(offeringId).lean();
  if (!offering) return null;
  const courses = await courseMapFor([offering]);
  return detailView(offering, courses);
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
    return detailView(created.toObject(), new Map([[course.code, course]]));
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new DuplicateOfferingError();
    throw error;
  }
}

export function createOfferingService() {
  return { listOfferingsForTerm, getOfferingById, createOffering };
}

export const offeringService = createOfferingService();
