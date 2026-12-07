import type { ClientSession } from "mongoose";
import { CourseOffering } from "./model.js";

export type MarketplaceSlotOccupancy = {
  courseCode: string;
  slotId: string;
  maximumCapacity: number;
  assignedStudentCount: number;
};

/**
 * Validate live offering slots referenced by whole-schedule assignments.
 * Confirms published offerings, current revisions, valid slot IDs, nonnegative
 * capacities and assigned counts that do not exceed maximum capacity.
 */
export async function assertMarketplaceOfferingSlots(
  input: {
    academicTermId: string;
    assignments: readonly {
      courseCode: string;
      offeringRevision: number;
      slotIds: readonly string[];
    }[];
  },
  session: ClientSession | null = null,
): Promise<{ ok: true; slots: MarketplaceSlotOccupancy[] } | { ok: false; reason: string }> {
  const courseCodes = [...new Set(input.assignments.map((assignment) => assignment.courseCode))];
  const offerings = await CourseOffering.find({
    academicTermId: input.academicTermId,
    courseCode: { $in: courseCodes },
  })
    .session(session)
    .lean();
  const byCode = new Map(offerings.map((offering) => [offering.courseCode, offering]));
  const slots: MarketplaceSlotOccupancy[] = [];

  for (const assignment of input.assignments) {
    const offering = byCode.get(assignment.courseCode);
    if (!offering) {
      return { ok: false, reason: `${assignment.courseCode}: offering not found.` };
    }
    if (!offering.published) {
      return { ok: false, reason: `${assignment.courseCode}: offering is not published.` };
    }
    if (offering.revision !== assignment.offeringRevision) {
      return { ok: false, reason: `${assignment.courseCode}: offering revision is stale.` };
    }

    for (const slotId of assignment.slotIds) {
      const slot = offering.slots.find((candidate) => candidate.id === slotId);
      if (!slot) {
        return {
          ok: false,
          reason: `${assignment.courseCode}: slot ${slotId} is not part of the offering.`,
        };
      }
      const assigned = slot.assignedStudentCount ?? 0;
      if (!Number.isInteger(slot.maximumCapacity) || slot.maximumCapacity < 0) {
        return {
          ok: false,
          reason: `${assignment.courseCode}: slot ${slotId} has an invalid maximum capacity.`,
        };
      }
      if (!Number.isInteger(assigned) || assigned < 0) {
        return {
          ok: false,
          reason: `${assignment.courseCode}: slot ${slotId} has an invalid assigned count.`,
        };
      }
      if (assigned > slot.maximumCapacity) {
        return {
          ok: false,
          reason: `${assignment.courseCode}: slot ${slotId} assigned count exceeds capacity.`,
        };
      }
      slots.push({
        courseCode: assignment.courseCode,
        slotId,
        maximumCapacity: slot.maximumCapacity,
        assignedStudentCount: assigned,
      });
    }
  }

  return { ok: true, slots };
}

/**
 * Prove a closed permutation of complete schedules produces zero net occupancy
 * change for every affected slot. Keys are courseCode|slotId → delta.
 */
export function marketplaceOccupancyDeltas(
  exchanges: readonly {
    from: readonly { courseCode: string; slotIds: readonly string[] }[];
    to: readonly { courseCode: string; slotIds: readonly string[] }[];
  }[],
) {
  const deltas = new Map<string, number>();
  const touch = (courseCode: string, slotId: string, delta: number) => {
    const key = `${courseCode}|${slotId}`;
    deltas.set(key, (deltas.get(key) ?? 0) + delta);
  };

  for (const exchange of exchanges) {
    const from = new Set(
      exchange.from.flatMap((assignment) =>
        assignment.slotIds.map((slotId) => `${assignment.courseCode}|${slotId}`),
      ),
    );
    const to = new Set(
      exchange.to.flatMap((assignment) =>
        assignment.slotIds.map((slotId) => `${assignment.courseCode}|${slotId}`),
      ),
    );
    for (const key of from) {
      if (!to.has(key)) {
        const [courseCode, slotId] = key.split("|") as [string, string];
        touch(courseCode, slotId, -1);
      }
    }
    for (const key of to) {
      if (!from.has(key)) {
        const [courseCode, slotId] = key.split("|") as [string, string];
        touch(courseCode, slotId, 1);
      }
    }
  }

  return deltas;
}

export function assertZeroNetOccupancy(
  exchanges: readonly {
    from: readonly { courseCode: string; slotIds: readonly string[] }[];
    to: readonly { courseCode: string; slotIds: readonly string[] }[];
  }[],
): { ok: true } | { ok: false; reason: string } {
  const deltas = marketplaceOccupancyDeltas(exchanges);
  for (const [key, delta] of deltas) {
    if (delta !== 0) {
      return {
        ok: false,
        reason: `Exchange would change occupancy for ${key} by ${delta}.`,
      };
    }
  }
  return { ok: true };
}
