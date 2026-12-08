import { CourseOffering } from "./model.js";
import { getCoursesByCodes } from "../courses/service.js";
import { components } from "./contract.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import type { ClientSession } from "mongoose";
import { demoTermId } from "../terms/demo-terms.js";

export const demoCourseCodes = [
  "MATH 501",
  "DMET 501",
  "CSEN 501",
  "CSEN 503",
  "CSEN 605",
  "CSEN 502",
  "DMET 502",
];
export async function getRetainedOfferingCourseCodes(protectedTermIds: readonly string[]) {
  return CourseOffering.distinct("courseCode", {
    $or: [{ seedTag: { $ne: demoSeedTag } }, { academicTermId: { $in: protectedTermIds } }],
  });
}
export async function getRetainedOfferingTermIds() {
  return CourseOffering.distinct("academicTermId", { seedTag: { $ne: demoSeedTag } });
}
export async function provisionDemoOfferings(
  mode: "create" | "delete",
  academicTermId?: string,
  protectedTermIds: readonly string[] = [],
  onInserted?: (offeringId: string) => void,
) {
  if (mode === "delete") {
    await CourseOffering.deleteMany({
      seedTag: demoSeedTag,
      academicTermId: { $nin: protectedTermIds },
    });
    return [];
  }
  if (!academicTermId) return [];
  await CourseOffering.init();
  const courses = await getCoursesByCodes(demoCourseCodes);
  let position = 0;
  const times = [
    ["08:30", "10:30"],
    ["10:45", "12:45"],
    ["13:00", "15:00"],
  ] as const;
  for (const code of demoCourseCodes) {
    const course = courses.find((c) => c.code === code);
    if (!course?.requiredSessions || course.seedTag !== demoSeedTag) continue;
    const slots = components.flatMap((component) =>
      Array.from({ length: course.requiredSessions![component] }, (_, index) => {
        const current = position++;
        const time = times[current % 3]!;
        return {
          id: `${component}-1-${index + 1}`,
          component,
          groupNumber: "1",
          sessionNumber: index + 1,
          day: [6, 0, 1, 2, 3, 4][Math.floor(current / 3)]!,
          startTime: time[0],
          endTime: time[1],
          room:
            component === "lab"
              ? `Lab ${Math.floor(current / 3) + 1}`
              : `C${Math.floor(current / 3) + 1}.101`,
          instructor: `Demo instructor — ${code}`,
          maximumCapacity: 40,
          assignedStudentCount: 0,
        };
      }),
    );
    // The normal-student demo needs a real alternate standard group for the
    // whole-schedule swap screen. Keep its component/session structure equal
    // to Group 1, while shifting its weekly days so it is a distinct timetable.
    const alternateGroupSlots = slots.map((slot) => ({
      ...slot,
      id: slot.id.replace(`-${slot.groupNumber}-`, "-2-"),
      groupNumber: "2",
      day: (slot.day + 2) % 7,
      room: slot.room,
    }));
    const group3Slots = slots.map((slot) => ({
      ...slot,
      id: slot.id.replace(`-${slot.groupNumber}-`, "-3-"),
      groupNumber: "3",
      day: (slot.day + 4) % 7,
      room: slot.room,
    }));
    const firstAlternateSlotId = alternateGroupSlots[0]!.id;
    const firstGroup3SlotId = group3Slots[0]!.id;
    const inserted = await CourseOffering.updateOne(
      { academicTermId, courseCode: code },
      {
        $setOnInsert: {
          academicTermId,
          courseCode: code,
          revision: 1,
          published: true,
          instructors: [`Demo instructor — ${code}`],
          eligibleGroups: course.majors.map((major) => ({ major, semester: 5 })),
          slots: [...slots, ...alternateGroupSlots, ...group3Slots],
          seedTag: demoSeedTag,
        },
      },
      { upsert: true, runValidators: true },
    );
    if (inserted.upsertedId) onInserted?.(inserted.upsertedId.toString());
    // Existing demo installations predate Group 2. Add its missing slots on
    // rerun without replacing administrator-managed offering data.
    await CourseOffering.updateOne(
      { academicTermId, courseCode: code, "slots.id": { $ne: firstAlternateSlotId } },
      { $push: { slots: { $each: alternateGroupSlots } } },
      { runValidators: true },
    );
    // Marketplace circular demos need Group 3; add missing slots without rewriting
    // administrator-managed offering rows.
    await CourseOffering.updateOne(
      { academicTermId, courseCode: code, "slots.id": { $ne: firstGroup3SlotId } },
      { $push: { slots: { $each: group3Slots } } },
      { runValidators: true },
    );
  }
  return CourseOffering.find({ academicTermId, seedTag: demoSeedTag }).lean();
}

export async function synchronizeDemoSlotCounts(
  schedules: readonly {
    academicTermId: string;
    assignments: readonly { courseCode: string; slotIds: readonly string[] }[];
  }[],
  session: ClientSession,
) {
  const fillMarketplaceGroups = process.env.CHRONOS_DEMO_MARKETPLACE_FIXTURES === "true";
  const offerings = await CourseOffering.find({ seedTag: demoSeedTag }).session(session);
  for (const offering of offerings) {
    for (const slot of offering.slots) {
      slot.assignedStudentCount = schedules.filter(
        (record) =>
          record.academicTermId === offering.academicTermId &&
          record.assignments.some(
            (a) => a.courseCode === offering.courseCode && a.slotIds.includes(slot.id),
          ),
      ).length;
      // Marketplace circular demos must exercise genuinely full groups (assigned === max).
      // Cap maximumCapacity to the live assigned count for groups 1–3 so the exchange is a
      // zero-net permutation of full seats rather than a claim that capacity remains free.
      if (
        fillMarketplaceGroups &&
        offering.academicTermId === demoTermId &&
        (slot.groupNumber === "1" || slot.groupNumber === "2" || slot.groupNumber === "3") &&
        slot.assignedStudentCount > 0
      ) {
        slot.maximumCapacity = slot.assignedStudentCount;
      }
    }
    await offering.save({ session });
  }
}
