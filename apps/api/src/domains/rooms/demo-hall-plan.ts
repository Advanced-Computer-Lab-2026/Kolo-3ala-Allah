import type { DemoLectureRequirement } from "../offerings/demo-lecture-requirements.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";

type Hours = { day: number; startTime: string; endTime: string };
export type DemoHallInventory = {
  code: string;
  locationType?: string | null;
  seedTag?: string | null;
  active: boolean;
  capacity: number;
  aliases: readonly string[];
  aliasKeys: readonly string[];
  openingHours: readonly Hours[];
};
const key = (label: string) => label.trim().toLowerCase();
export function buildDemoHallPlan(
  requirements: readonly DemoLectureRequirement[],
  inventory: readonly DemoHallInventory[],
) {
  const lectures = [...requirements].sort(
    (a, b) =>
      a.day - b.day ||
      a.startTime.localeCompare(b.startTime) ||
      b.endTime.localeCompare(a.endTime) ||
      a.offeringId.localeCompare(b.offeringId) ||
      a.slotId.localeCompare(b.slotId),
  );
  for (const lesson of lectures)
    if (
      !Number.isInteger(lesson.capacity) ||
      lesson.capacity < 1 ||
      lesson.capacity > 10000 ||
      !Number.isInteger(lesson.day) ||
      lesson.day < 0 ||
      lesson.day > 6 ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(lesson.startTime) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(lesson.endTime) ||
      lesson.startTime >= lesson.endTime
    )
      throw new Error(`Invalid demo lecture requirement: ${lesson.courseCode} / ${lesson.slotId}.`);
  const claimed = new Set(
    inventory.flatMap((room) => [room.code, ...room.aliases, ...room.aliasKeys]).map(key),
  );
  const halls = inventory
    .filter(
      (room) =>
        room.seedTag === demoSeedTag &&
        room.locationType === "lecture-hall" &&
        room.active &&
        /^H[1-9]\d*$/.test(room.code),
    )
    .sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)))
    .map((room) => ({
      code: room.code,
      capacity: room.capacity,
      openingHours: [...room.openingHours],
      isNew: false,
      assigned: [] as DemoLectureRequirement[],
    }));
  let next = 1;
  for (const lesson of lectures) {
    let hall = halls.find(
      (candidate) =>
        (candidate.isNew || candidate.capacity >= lesson.capacity) &&
        (candidate.isNew ||
          candidate.openingHours.some(
            (hour) =>
              hour.day === lesson.day &&
              hour.startTime <= lesson.startTime &&
              hour.endTime >= lesson.endTime,
          )) &&
        !candidate.assigned.some(
          (other) =>
            other.day === lesson.day &&
            other.startTime < lesson.endTime &&
            lesson.startTime < other.endTime,
        ),
    );
    if (!hall) {
      while (claimed.has(`h${next}`)) next++;
      const code = `H${next++}`;
      claimed.add(key(code));
      hall = { code, capacity: lesson.capacity, openingHours: [], isNew: true, assigned: [] };
      halls.push(hall);
      halls.sort((a, b) => Number(a.code.slice(1)) - Number(b.code.slice(1)));
    }
    hall.assigned.push(lesson);
    if (hall.isNew) hall.capacity = Math.max(hall.capacity, lesson.capacity);
  }
  const newHalls = halls
    .filter((hall) => hall.isNew)
    .map((hall) => ({
      code: hall.code,
      capacity: hall.capacity,
      openingHours: [...new Set(hall.assigned.map((lesson) => lesson.day))].sort().map((day) => {
        const times = hall.assigned.filter((lesson) => lesson.day === day);
        return {
          day,
          startTime: times.map((lesson) => lesson.startTime).sort()[0]!,
          endTime: times
            .map((lesson) => lesson.endTime)
            .sort()
            .at(-1)!,
        };
      }),
    }));
  return {
    sizingOnly: true as const,
    assignmentsApplied: false,
    lectureCount: lectures.length,
    termIds: [...new Set(lectures.map((lesson) => lesson.academicTermId))].sort(),
    newHalls,
    plannedLocations: halls.flatMap((hall) =>
      hall.assigned.map((lesson) => ({ ...lesson, hallCode: hall.code })),
    ),
    limitations: [
      "Weekly sizing conservatively treats all tagged teaching terms as overlapping.",
      "Actual location assignment, closures, reservations and cross-term migration validation remain for Step 3.",
    ],
  };
}
