import { createHash } from "node:crypto";
import type { ClientSession } from "mongoose";
import {
  readDemoLocationOfferings,
  writeDemoLocations,
} from "../offerings/demo-location-records.js";
import { readDemoLocationTerms } from "../terms/demo-location-records.js";
import {
  advanceLocationOfferingReferences,
  assertInitialLocationOfferingUnused,
} from "../schedules/demo-location-references.js";
import {
  acquireOfferingLocationMutation,
  prepareOfferingTermMutation,
} from "../offerings/mutation.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { Room } from "./model.js";
import { RoomReservation, RoomBlock } from "./occupancy-model.js";
import { buildDemoLocationPlan } from "./demo-location-plan.js";
import { assertRoomReservationsFitTeaching } from "./timetable-protection.js";

async function inspect(reviewedRoomIds: readonly string[], session: ClientSession | null = null) {
  // Do not parallelize reads on a transaction session.
  const offerings = await readDemoLocationOfferings(session);
  const rooms = await Room.find().sort({ _id: 1 }).session(session).lean();
  const terms = await readDemoLocationTerms(session);
  const reservations = await RoomReservation.find({ status: "confirmed" })
    .sort({ _id: 1 })
    .session(session)
    .lean();
  const blocks = await RoomBlock.find({ active: true }).sort({ _id: 1 }).session(session).lean();
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        offerings,
        rooms,
        terms,
        reservations,
        blocks,
        reviewedRoomIds: [...reviewedRoomIds].sort(),
      }),
    )
    .digest("hex");
  return {
    offerings,
    rooms,
    report: {
      fingerprint,
      ...buildDemoLocationPlan(offerings, rooms, terms, reservations, blocks, reviewedRoomIds),
    },
  };
}
export async function previewDemoLocationChanges(reviewedRoomIds: readonly string[] = []) {
  return (await inspect(reviewedRoomIds)).report;
}
export async function applyDemoLocationChanges(
  expectedFingerprint: string,
  reviewedRoomIds: readonly string[] = [],
  initialOfferingIds: readonly string[] = [],
) {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo location migration cannot run in production.");
  if (!/^[a-f0-9]{64}$/.test(expectedFingerprint))
    throw new Error("Supply the fingerprint from a fresh preview.");
  const initial = await inspect(reviewedRoomIds);
  if (initial.report.fingerprint !== expectedFingerprint)
    throw new Error("Location data changed; preview again.");
  if (!initial.report.conflictFree) throw new Error(initial.report.blockers.join("\n"));
  const termIds = [
    ...new Set(
      initial.offerings
        .filter((offering) => offering.seedTag === demoSeedTag)
        .map((offering) => offering.academicTermId),
    ),
  ].sort();
  for (const termId of termIds) await prepareOfferingTermMutation(termId);
  return withCourseCatalogueMutation(async (session) => {
    for (const termId of termIds) await acquireOfferingLocationMutation(termId, session);
    const current = await inspect(reviewedRoomIds, session);
    if (current.report.fingerprint !== expectedFingerprint)
      throw new Error("Location data changed; preview again.");
    if (!current.report.conflictFree) throw new Error(current.report.blockers.join("\n"));
    if (current.report.newRooms.length)
      await Room.insertMany(
        current.report.newRooms.map((room) => ({
          ...room,
          seedTag: demoSeedTag,
          building: "Fictional demo locations",
          aliases: [room.code],
          aliasKeys: [room.code.toLowerCase()],
          active: true,
          bookable: false,
          reviewedAt: null,
          reviewedBy: null,
        })),
        { session },
      );
    for (const change of current.report.catalogueChanges) {
      const room = current.rooms.find((candidate) => candidate._id.toString() === change.roomId)!;
      const result = await Room.updateOne(
        { _id: room._id, revision: room.revision, aliases: room.aliases, code: room.code },
        {
          $set: {
            code: change.after.code,
            aliases: change.after.aliases,
            aliasKeys: change.after.aliases.map((label) => label.trim().toLowerCase()),
          },
          $inc: { revision: 1 },
        },
        { session, runValidators: true },
      );
      if (result.matchedCount !== 1) throw new Error("Room changed; preview again.");
    }
    let updatedOfferings = 0,
      updatedScheduleReferences = 0;
    for (const offering of current.offerings) {
      const changes = current.report.changes.filter(
        (change) => change.offeringId === offering._id.toString(),
      );
      if (!changes.length) continue;
      const initialize = initialOfferingIds.includes(offering._id.toString());
      if (initialize)
        await assertInitialLocationOfferingUnused(
          offering.academicTermId,
          offering.courseCode,
          session,
        );
      if (
        await writeDemoLocations(
          offering,
          new Map(changes.map((change) => [change.slotId, change.after])),
          session,
          initialize,
        )
      ) {
        updatedOfferings++;
        if (!initialize)
          updatedScheduleReferences += await advanceLocationOfferingReferences(
            offering.academicTermId,
            offering.courseCode,
            offering.revision,
            session,
          );
      }
    }
    // Historical bookings/blocks are preserved. The planner checks their recorded
    // occurrences too; this existing guard independently protects future bookings.
    await assertRoomReservationsFitTeaching(session);
    return { ...current.report, applied: true, updatedOfferings, updatedScheduleReferences };
  });
}
