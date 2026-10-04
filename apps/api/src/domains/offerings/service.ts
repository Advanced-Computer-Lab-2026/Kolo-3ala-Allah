import { CourseOffering } from "./model.js";
import { getCoursesByCodes } from "../courses/service.js";
import type { OfferingDetailView, OfferingListItemView, SlotComponent } from "./contract.js";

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

export function createOfferingService() {
  return { listOfferingsForTerm, getOfferingById };
}

export const offeringService = createOfferingService();
